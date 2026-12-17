#!/bin/sh
# Run from a sourced Foundation v10 environment, one fresh captive pose at a time.
set -eu
if [ "$#" -ne 1 ] || [ "${WM_PROJECT_VERSION:-}" != 10 ]; then
    echo "Source OpenFOAM Foundation 10 and run: sh tools/cfd/run.sh CASE/centre" >&2
    exit 1
fi
for utility in surfaceCheck blockMesh surfaceFeatures snappyHexMesh checkMesh setFields interFoam; do
    command -v "$utility" >/dev/null || { echo "Missing $utility" >&2; exit 1; }
done
cd "$1"
if [ ! -f ../case.json ] || [ ! -f 0.orig/alpha.water ] || [ -e constant/polyMesh ] || [ -e 0 ] || [ -e postProcessing ]; then
    echo "Expected a fresh generated pose directory; do not reuse old output." >&2
    exit 1
fi
surfaceCheck -checkSelfIntersection constant/geometry/hull.stl >log.surfaceCheck 2>&1
grep -q 'Surface is closed' log.surfaceCheck || { echo "Inspect log.surfaceCheck" >&2; exit 1; }
grep -q 'Surface is not self-intersecting' log.surfaceCheck || { echo "Inspect log.surfaceCheck" >&2; exit 1; }
blockMesh >log.blockMesh 2>&1
surfaceFeatures >log.surfaceFeatures 2>&1
snappyHexMesh -overwrite >log.snappyHexMesh 2>&1
checkMesh -allGeometry -allTopology >log.checkMesh 2>&1
grep -q 'Mesh OK' log.checkMesh || { echo "Inspect log.checkMesh" >&2; exit 1; }
cp -R 0.orig 0
setFields >log.setFields 2>&1
interFoam >log.interFoam 2>&1
test -s postProcessing/hullLoads/0/forces.dat
