"""
quadsim.py —— 300 元自制 ESP32 小四轴的简化物理仿真 + 飞控算法

这份代码有两部分：
  1. Quad      : “真实世界”——四轴的刚体动力学、电机、电池、传感器噪声
  2. FlightCtl : “飞控”——和 firmware/drone_fc 里 C++ 代码同样的算法：
                  Mahony 姿态解算 -> 角度环(P) -> 角速度环(PID) -> 电机混控

坐标系：机体系 FRD（x 向前，y 向右，z 向下），世界系 NED（北、东、地）。
角度正方向：横滚(roll)右翼向下为正，俯仰(pitch)抬头为正，偏航(yaw)机头向右为正。

电机编号（和 Betaflight 一样，从上往下看）：
        前
   M4(CW)   M2(CCW)
       \\   /
        \\ /
        / \\
       /   \\
   M3(CCW)  M1(CW)
        后
"""
import numpy as np

G = 9.81


# ----------------------------------------------------------------------------
# 小工具：四元数
# ----------------------------------------------------------------------------
def q_mul(a, b):
    w1, x1, y1, z1 = a
    w2, x2, y2, z2 = b
    return np.array([
        w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2,
        w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2,
        w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2,
        w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2,
    ])


def q_to_R(q):
    """四元数 -> 旋转矩阵（机体系 -> 世界系）"""
    w, x, y, z = q
    return np.array([
        [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
        [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
        [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)],
    ])


def q_to_euler(q):
    """返回 roll, pitch, yaw（弧度）"""
    w, x, y, z = q
    roll = np.arctan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y))
    pitch = np.arcsin(np.clip(2 * (w * y - z * x), -1, 1))
    yaw = np.arctan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z))
    return np.array([roll, pitch, yaw])


def euler_to_q(roll, pitch, yaw):
    cr, sr = np.cos(roll / 2), np.sin(roll / 2)
    cp, sp = np.cos(pitch / 2), np.sin(pitch / 2)
    cy, sy = np.cos(yaw / 2), np.sin(yaw / 2)
    return np.array([
        cr * cp * cy + sr * sp * sy,
        sr * cp * cy - cr * sp * sy,
        cr * sp * cy + sr * cp * sy,
        cr * cp * sy - sr * sp * cy,
    ])


# ----------------------------------------------------------------------------
# 机体参数（按 300 元方案估算：8520 空心杯 + 65mm 桨 + 1S 500mAh，约 45g）
# ----------------------------------------------------------------------------
class Params:
    mass = 0.045            # kg，起飞重量
    arm = 0.050             # m，电机到中心距离（轴距 100mm）
    Ixx = 2.5e-5            # kg·m²，绕 x 轴转动惯量
    Iyy = 2.5e-5
    Izz = 4.5e-5
    T_max = 0.22            # N，单个电机满电满油门推力（约 22 克力）
    km = 0.006              # m，反扭矩/推力 系数
    motor_tau = 0.030       # s，空心杯电机转速响应时间常数
    drag = 0.04             # N/(m/s)，简化线性空气阻力（含桨叶阻力）
    v_full = 4.2            # V，满电电压
    # 传感器噪声（MPU6050 量级，含机架振动）
    gyro_noise = 0.02       # rad/s（每个采样的标准差）
    gyro_bias = np.array([0.03, -0.02, 0.01])  # rad/s，零偏（上电校准后会剩一点）
    acc_noise = 0.6         # m/s²（电机振动很大，所以加速度计噪声大）


# ----------------------------------------------------------------------------
# “真实世界”
# ----------------------------------------------------------------------------
class Quad:
    def __init__(self, p=Params, seed=0):
        self.p = p
        self.rng = np.random.default_rng(seed)
        self.pos = np.zeros(3)
        self.vel = np.zeros(3)
        self.q = np.array([1.0, 0, 0, 0])
        self.w = np.zeros(3)                     # 机体角速度
        self.motor_w = np.zeros(4)               # 电机“归一化转速”(0~1)
        self.vbat = 4.1
        self.I = np.diag([p.Ixx, p.Iyy, p.Izz])
        self.Iinv = np.linalg.inv(self.I)
        d = p.arm / np.sqrt(2)
        # 电机位置（FRD）：M1 右后 M2 右前 M3 左后 M4 左前
        self.mpos = np.array([[-d, d, 0], [d, d, 0], [-d, -d, 0], [d, -d, 0]])
        # 旋转方向：CW=+1（反扭矩让机身逆时针转，偏航为负）
        self.mdir = np.array([+1, -1, -1, +1])
        self.ext_force = np.zeros(3)             # 外部扰动（阵风），世界系
        self.ext_torque = np.zeros(3)
        self.acc_world = np.zeros(3)

    def thrusts(self):
        # 推力 ∝ 转速²，转速 ∝ 电压 × PWM
        v = getattr(self, "vbat_load", self.vbat)
        return self.p.T_max * (v / self.p.v_full) ** 2 * self.motor_w ** 2

    def step(self, pwm, dt):
        """pwm: 4 个电机的占空比 0~1"""
        p = self.p
        pwm = np.clip(pwm, 0, 1)
        # 电机一阶惯性
        self.motor_w += (pwm - self.motor_w) * (dt / p.motor_tau)
        T = self.thrusts()
        # 力和力矩（机体系）
        F_body = np.array([0, 0, -T.sum()])
        tau = np.zeros(3)
        for i in range(4):
            tau += np.cross(self.mpos[i], [0, 0, -T[i]])
            tau[2] += -self.mdir[i] * p.km * T[i]
        tau += self.ext_torque
        R = q_to_R(self.q)
        acc = (R @ F_body + self.ext_force - p.drag * self.vel) / p.mass + np.array([0, 0, G])
        # 地面：不能钻到地底下（z 向下为正，z=0 是地面）
        if self.pos[2] >= 0 and acc[2] > 0:
            acc[2] = 0
            self.vel[2] = min(self.vel[2], 0)
            self.vel[:2] *= 0.9
        self.acc_world = acc
        self.vel += acc * dt
        self.pos += self.vel * dt
        self.pos[2] = min(self.pos[2], 0)
        # 姿态
        wdot = self.Iinv @ (tau - np.cross(self.w, self.I @ self.w))
        self.w += wdot * dt
        dq = 0.5 * q_mul(self.q, np.concatenate([[0], self.w]))
        self.q += dq * dt
        self.q /= np.linalg.norm(self.q)
        # 电池：放电 + 大电流下的压降（内阻）
        current = 8.0 * self.motor_w.mean() ** 2          # 粗略：满油门 4 个电机共约 8A
        # 开路电压随用掉的电量下降（锂电池放电曲线的直线近似：4.15V -> 3.5V）
        self.mah_used = getattr(self, "mah_used", 0.0) + current * dt / 3.6
        self.vbat = 4.15 - 0.65 * self.mah_used / 500.0
        self.vbat_load = self.vbat - 0.06 * current       # 内阻约 60mΩ 带来的压降

    def imu(self):
        """模拟 MPU6050 的输出：陀螺仪 (rad/s)、加速度计 (m/s²)"""
        p = self.p
        gyro = self.w + p.gyro_bias + self.rng.normal(0, p.gyro_noise, 3)
        R = q_to_R(self.q)
        # 加速度计测的是“比力”：真实加速度减去重力
        f = R.T @ (self.acc_world - np.array([0, 0, G]))
        acc = f + self.rng.normal(0, p.acc_noise, 3)
        return gyro, acc

    def baro_alt(self):
        """气压计高度（向上为正），噪声约 ±10cm"""
        return -self.pos[2] + self.rng.normal(0, 0.10)


# ----------------------------------------------------------------------------
# 飞控算法（与固件里的 C++ 代码一一对应）
# ----------------------------------------------------------------------------
class PID:
    def __init__(self, kp, ki, kd, i_limit, out_limit, d_lpf_hz=30):
        self.kp, self.ki, self.kd = kp, ki, kd
        self.i_limit, self.out_limit = i_limit, out_limit
        self.i = 0.0
        self.prev_meas = None
        self.d_f = 0.0
        self.d_lpf_hz = d_lpf_hz

    def reset(self):
        self.i = 0.0
        self.prev_meas = None
        self.d_f = 0.0

    def update(self, sp, meas, dt):
        err = sp - meas
        self.i = np.clip(self.i + self.ki * err * dt, -self.i_limit, self.i_limit)
        # 微分作用在“测量值”上（避免设定值突变时的冲击，叫 derivative on measurement）
        d = 0.0 if self.prev_meas is None else -(meas - self.prev_meas) / dt
        self.prev_meas = meas
        a = dt / (dt + 1 / (2 * np.pi * self.d_lpf_hz))   # 微分项低通滤波
        self.d_f += a * (d - self.d_f)
        out = self.kp * err + self.i + self.kd * self.d_f
        return float(np.clip(out, -self.out_limit, self.out_limit))


class Mahony:
    """Mahony 互补滤波：陀螺仪积分 + 加速度计慢慢纠正"""

    def __init__(self, kp=0.4, ki=0.01):
        self.q = np.array([1.0, 0, 0, 0])
        self.kp, self.ki = kp, ki
        self.ei = np.zeros(3)

    def update(self, gyro, acc, dt):
        g = np.array(gyro, dtype=float)
        n = np.linalg.norm(acc)
        if n > 1e-3:
            a = -np.asarray(acc) / n        # 静止时加速度计指向“上”，取反得到重力方向
            R = q_to_R(self.q)
            v = R[2, :]                     # 估计的重力方向（机体系）
            e = np.cross(a, v)
            self.ei += self.ki * e * dt
            g = g + self.kp * e + self.ei
        dq = 0.5 * q_mul(self.q, np.concatenate([[0], g]))
        self.q = self.q + dq * dt
        self.q /= np.linalg.norm(self.q)
        return self.q


class FlightCtl:
    """串级 PID：角度环(外环) -> 角速度环(内环) -> 混控"""

    def __init__(self, gains=None, use_estimator=True):
        g = dict(
            angle_kp=6.0,                        # 角度误差(rad) -> 目标角速度(rad/s)
            rate_rp=(0.020, 0.15, 0.0006),       # 横滚/俯仰角速度环 Kp Ki Kd
            rate_y=(0.040, 0.10, 0.0),           # 偏航角速度环
            max_rate=np.radians(300),
            thrust_linearize=True,
        )
        if gains:
            g.update(gains)
        self.g = g
        self.use_estimator = use_estimator
        rp = g["rate_rp"]
        self.pid_roll = PID(*rp, i_limit=0.1, out_limit=0.3)
        self.pid_pitch = PID(*rp, i_limit=0.1, out_limit=0.3)
        self.pid_yaw = PID(*g["rate_y"], i_limit=0.1, out_limit=0.2, d_lpf_hz=20)
        self.est = Mahony()
        self.gyro_bias = np.zeros(3)
        self.gyro_f = np.zeros(3)
        self.last = {}

    def update(self, gyro, acc, sp, dt, true_q=None):
        """
        sp: dict(roll, pitch [rad], yaw_rate [rad/s], throttle [0~1], 或 mode='rate')
        返回 4 个电机 PWM
        """
        g = self.g
        gyro = np.asarray(gyro) - self.gyro_bias
        # 陀螺仪一阶低通（约 80Hz），滤掉电机振动
        a = dt / (dt + 1 / (2 * np.pi * 80))
        self.gyro_f += a * (gyro - self.gyro_f)
        q = self.est.update(gyro, acc, dt) if self.use_estimator else true_q
        roll, pitch, _ = q_to_euler(q)
        # ---- 外环：角度 -> 目标角速度 ----
        if sp.get("mode", "angle") == "angle":
            rr = np.clip(g["angle_kp"] * (sp["roll"] - roll), -g["max_rate"], g["max_rate"])
            pr = np.clip(g["angle_kp"] * (sp["pitch"] - pitch), -g["max_rate"], g["max_rate"])
        else:  # 手动（特技）模式：摇杆直接给角速度
            rr, pr = sp["roll_rate"], sp["pitch_rate"]
        yr = sp.get("yaw_rate", 0.0)
        # ---- 内环：角速度 -> 力矩指令 ----
        u_r = self.pid_roll.update(rr, self.gyro_f[0], dt)
        u_p = self.pid_pitch.update(pr, self.gyro_f[1], dt)
        u_y = self.pid_yaw.update(yr, self.gyro_f[2], dt)
        thr = sp["throttle"]
        if thr < 0.05:                       # 油门很低时清积分，防止地面上积分累积
            for pid in (self.pid_roll, self.pid_pitch, self.pid_yaw):
                pid.reset()
        # ---- 混控（X 型）----
        m = np.array([
            thr - u_r - u_p - u_y,   # M1 右后 CW
            thr - u_r + u_p + u_y,   # M2 右前 CCW
            thr + u_r - u_p + u_y,   # M3 左后 CCW
            thr + u_r + u_p - u_y,   # M4 左前 CW
        ])
        # 超出 0~1 时整体平移，优先保证姿态（叫 "air mode" 的简化版）
        if m.max() > 1:
            m -= m.max() - 1
        if m.min() < 0 and thr > 0.05:
            m -= m.min()
        m = np.clip(m, 0, 1)
        # 推力线性化：推力 ∝ PWM²，所以开根号让“指令”和“推力”成正比
        pwm = np.sqrt(m) if g["thrust_linearize"] else m
        self.last = dict(roll=roll, pitch=pitch, rr=rr, pr=pr, u=(u_r, u_p, u_y))
        return pwm, q


def hover_throttle(p=Params, vbat=3.9):
    """悬停所需的“推力指令”（线性化后）"""
    return p.mass * G / (4 * p.T_max * (vbat / p.v_full) ** 2)


def run(duration, setpoint_fn, gains=None, ctrl_hz=500, phys_hz=2000, seed=0,
        use_estimator=True, disturb_fn=None, alt_hold=None, start_alt=1.0, init_euler=(0, 0, 0),
        delay=0.003):
    """
    运行一次仿真，返回记录的数据字典。
    setpoint_fn(t) -> dict
    alt_hold: None 或 dict(kp, ki, kd, target_fn)，用气压计定高（升级内容预览）
    """
    quad = Quad(seed=seed)
    quad.pos[2] = -start_alt
    quad.q = euler_to_q(*init_euler)
    th0 = hover_throttle()
    quad.motor_w[:] = np.sqrt(th0)            # 从悬停状态开始
    fc = FlightCtl(gains, use_estimator)
    fc.est.q = quad.q.copy()
    # 模拟“上电静止校准陀螺仪”：能扣掉 90% 的零偏，剩下 10% 靠 Mahony 的积分项慢慢修
    fc.gyro_bias = quad.p.gyro_bias * 0.9
    dt = 1 / phys_hz
    ratio = phys_hz // ctrl_hz
    pwm = np.full(4, np.sqrt(th0))
    alt_pid = None
    if alt_hold:
        alt_pid = PID(alt_hold["kp"], alt_hold["ki"], alt_hold["kd"], i_limit=0.2, out_limit=0.3, d_lpf_hz=2)
        alt_f = start_alt
    log = {k: [] for k in ["t", "roll", "pitch", "yaw", "est_roll", "est_pitch", "sp_roll", "sp_pitch",
                           "wx", "wy", "wz", "pwm", "x", "y", "alt", "vbat", "thr", "baro"]}
    n = int(duration * phys_hz)
    # 真实系统里有延迟：I2C 读传感器、滤波、PWM 周期、电机建立转速……这里统一用 3ms 纯延迟模拟
    from collections import deque
    dq_len = max(1, int(round(delay * phys_hz)))
    pwm_queue = deque([pwm.copy()] * dq_len, maxlen=dq_len)
    for k in range(n):
        t = k * dt
        if disturb_fn:
            disturb_fn(t, quad)
        if k % ratio == 0:
            sp = dict(setpoint_fn(t))
            if alt_pid is not None:
                baro = quad.baro_alt()
                alt_f += 0.05 * (baro - alt_f)   # 气压计很吵，先低通
                sp["throttle"] = th0 + alt_pid.update(alt_hold["target_fn"](t), alt_f, ratio * dt)
            elif "throttle" not in sp:
                sp["throttle"] = th0
            gyro, acc = quad.imu()
            pwm, q_est = fc.update(gyro, acc, sp, ratio * dt, true_q=quad.q)
            e_true = q_to_euler(quad.q)
            e_est = q_to_euler(q_est)
            log["t"].append(t)
            log["roll"].append(e_true[0]); log["pitch"].append(e_true[1]); log["yaw"].append(e_true[2])
            log["est_roll"].append(e_est[0]); log["est_pitch"].append(e_est[1])
            log["sp_roll"].append(sp.get("roll", np.nan)); log["sp_pitch"].append(sp.get("pitch", np.nan))
            log["wx"].append(quad.w[0]); log["wy"].append(quad.w[1]); log["wz"].append(quad.w[2])
            log["pwm"].append(pwm.copy())
            log["x"].append(quad.pos[0]); log["y"].append(quad.pos[1]); log["alt"].append(-quad.pos[2])
            log["vbat"].append(getattr(quad, "vbat_load", quad.vbat)); log["thr"].append(sp["throttle"])
            log["baro"].append(alt_f if alt_pid is not None else np.nan)
        pwm_queue.append(pwm.copy())
        quad.step(pwm_queue[0], dt)
    return {k: np.array(v) for k, v in log.items()}
