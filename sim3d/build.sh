#!/bin/bash
# build.sh —— 把真实飞控固件编译成 WebAssembly（网页里跑的就是这份代码）
#
# 做法：把 firmware/drone_fc/src 下的固件源文件原样复制过来（一个字都不改），
#      再配上 hal/ 里的“假 Arduino”，用 clang 编译成 wasm32。
# 依赖：clang + wasm-ld（LLVM 15 以上），wasi-sysroot（https://github.com/WebAssembly/wasi-sdk/releases）
set -e
cd "$(dirname "$0")"
SYSROOT=${WASI_SYSROOT:-/home/user/tools/wasi-sysroot}
RT=${WASI_RT:-/home/user/tools/libclang_rt.builtins-wasm32.a}
FW=../firmware/drone_fc/src
rm -rf build && mkdir -p build
cp $FW/main.cpp $FW/config.h $FW/imu.h $FW/ahrs.h $FW/pid.h $FW/motors.h $FW/radio.h ../firmware/common/protocol.h build/
# 记录指纹，证明和固件完全一致
(cd build && sha256sum main.cpp config.h imu.h ahrs.h pid.h motors.h radio.h protocol.h) > web/fw_sources.sha256.txt
(cd $FW && sha256sum main.cpp config.h imu.h ahrs.h pid.h motors.h radio.h; cd ../../common && sha256sum protocol.h) | diff - web/fw_sources.sha256.txt
cp hal/* build/
cd build
FLAGS="--target=wasm32-wasi --sysroot=$SYSROOT -O2 -fno-exceptions -fno-rtti -I. -std=gnu++17 -D_GNU_SOURCE"
clang++ $FLAGS -c main.cpp -o main.o
clang++ $FLAGS -c glue.cpp -o glue.o
clang++ --target=wasm32-wasi --sysroot=$SYSROOT -mexec-model=reactor \
  -Wl,--no-entry -Wl,--export=_initialize -Wl,--export=memory -Wl,--allow-undefined \
  main.o glue.o -o ../web/fw.wasm -lc $RT
cd ..
ls -la web/fw.wasm
