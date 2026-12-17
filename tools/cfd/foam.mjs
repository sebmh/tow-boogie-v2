// Foundation OpenFOAM 10 (not OpenCFD's date-numbered releases).
export const grids = {
  coarse: { cellsPerM: 10, maxCo: 0.4 },
  medium: { cellsPerM: 15, maxCo: 0.4 },
  fine: { cellsPerM: 20, maxCo: 0.4 },
  halfCo: { cellsPerM: 15, maxCo: 0.2 },
};

function dictionary(name, text, type = 'dictionary') {
  return `FoamFile
{
    version 2.0;
    format ascii;
    class ${type};
    object ${name};
}
${text.trim()}\n`;
}

function blockMesh(n) {
  // Split at the undisturbed interface: each phase has a fixed inlet.
  const vertices = [-2.4, 0, 1.6].flatMap(z =>
    [[-9.6, -3.2], [3.2, -3.2], [3.2, 3.2], [-9.6, 3.2]].map(([x, y]) => `(${x} ${y} ${z})`));
  const cells = h => `(${Math.round(n * 12.8)} ${Math.round(n * 6.4)} ${Math.round(n * h)})`;
  return `
scale 1;
vertices (${vertices.join('\n')});
blocks
(
    hex (0 1 2 3 4 5 6 7) ${cells(2.4)} simpleGrading (1 1 1)
    hex (4 5 6 7 8 9 10 11) ${cells(1.6)} simpleGrading (1 1 1)
);
boundary
(
    waterIn { type patch; faces ((1 2 6 5)); }
    airIn   { type patch; faces ((5 6 10 9)); }
    outlet  { type patch; faces ((0 4 7 3) (4 8 11 7)); }
    top     { type patch; faces ((8 9 10 11)); }
    far     { type symmetry; faces ((0 3 2 1) (0 1 5 4) (4 5 9 8) (3 7 6 2) (7 11 10 6)); }
);
`;
}

const snappy = `
castellatedMesh true;
snap true;
addLayers false;
geometry
{
    hull { type triSurfaceMesh; file "hull.stl"; }
    interfaceBand { type searchableBox; min (-3 -1 -0.15); max (1.5 1 0.15); }
}
castellatedMeshControls
{
    maxLocalCells 12000000;
    maxGlobalCells 12000000;
    minRefinementCells 0;
    nCellsBetweenLevels 3;
    features ({ file "hull.eMesh"; level 3; });
    refinementSurfaces { hull { level (3 3); patchInfo { type wall; } } }
    refinementRegions { interfaceBand { mode inside; level 2; } }
    resolveFeatureAngle 35;
    insidePoint (2.137 0.163 -0.573);
    allowFreeStandingZoneFaces true;
}
snapControls
{
    nSmoothPatch 3;
    tolerance 1.5;
    nSolveIter 50;
    nRelaxIter 5;
    nFeatureSnapIter 10;
    explicitFeatureSnap true;
}
addLayersControls {}
meshQualityControls
{
    maxNonOrtho 70;
    maxBoundarySkewness 20;
    maxInternalSkewness 4;
    maxConcave 80;
    minVol 1e-15;
    minTetQuality 1e-30;
    minTwist 0.05;
    minDeterminant 0.001;
    minFaceWeight 0.05;
    minVolRatio 0.01;
    nSmoothScale 4;
    errorReduction 0.75;
}
mergeTolerance 1e-7;`;

const schemes = `
ddtSchemes { default Euler; }
gradSchemes { default Gauss linear; }
divSchemes
{
    default none;
    div(rhoPhi,U) Gauss linearUpwind grad(U);
    div(phi,alpha) Gauss interfaceCompression vanLeer 1;
    div(phi,k) Gauss upwind;
    div(phi,omega) Gauss upwind;
    div(((rho*nuEff)*dev2(T(grad(U))))) Gauss linear;
}
laplacianSchemes { default Gauss linear corrected; }
interpolationSchemes { default linear; }
snGradSchemes { default corrected; }
wallDist { method meshWave; }`;

const solution = `
solvers
{
    "alpha.water.*"
    {
        nAlphaCorr 2;
        nAlphaSubCycles 1;
        MULESCorr yes;
        nLimiterIter 5;
        solver smoothSolver;
        smoother symGaussSeidel;
        tolerance 1e-8;
        relTol 0;
    }
    "pcorr.*" { solver PCG; preconditioner DIC; tolerance 1e-6; relTol 0; }
    p_rgh { solver GAMG; smoother DIC; tolerance 1e-7; relTol 0.01; }
    p_rghFinal { $p_rgh; relTol 0; }
    "(U|k|omega).*" { solver smoothSolver; smoother symGaussSeidel; tolerance 1e-7; relTol 0; }
}
PIMPLE
{
    momentumPredictor no;
    nOuterCorrectors 1;
    nCorrectors 3;
    nNonOrthogonalCorrectors 1;
}`;

function initial(speed) {
  const u = `(${-speed} 0 0)`;
  const fixed = value => `type fixedValue; value uniform ${value};`;
  const wall = (type, value) => `type ${type}; value uniform ${value};`;
  const zero = 'type zeroGradient;';
  const open = 'type pressureInletOutletVelocity; value uniform (0 0 0);';
  const air = 'type inletOutlet; inletValue uniform 0; value uniform 0;';
  const k = 1.5 * (0.01 * speed) ** 2, omega = Math.sqrt(k) / (0.09 ** 0.25 * 0.04);
  function field(name, dimensions, value, inlet, outlet, top, hull, upper = inlet) {
    return dictionary(name, `
dimensions [${dimensions} 0 0 0 0];
internalField uniform ${value};
boundaryField
{
    waterIn { ${inlet} }
    airIn   { ${upper} }
    far     { type symmetry; }
    top     { ${top} }
    outlet  { ${outlet} }
    hull    { ${hull} }
}`, name === 'U' ? 'volVectorField' : 'volScalarField');
  }
  const flux = wall('fixedFluxPressure', 0), nut = wall('calculated', 0);
  return {
    U: field('U', '0 1 -1', u, fixed(u), open, open, 'type noSlip;'),
    'alpha.water': field('alpha.water', '0 0 0', 0, fixed(1), zero, air, zero, fixed(0)),
    p_rgh: field('p_rgh', '1 -1 -2', 0, flux, fixed(0), fixed(0), flux),
    k: field('k', '0 2 -2', k, fixed(k), zero, zero, wall('kqRWallFunction', k)),
    omega: field('omega', '0 0 -1', omega, fixed(omega), zero, zero, wall('omegaWallFunction', omega)),
    nut: field('nut', '0 2 -1', 0, nut, nut, nut, wall('nutkWallFunction', 0)),
  };
}

export function foamFiles({ speedMps, grid, endTimeS, density }, pose) {
  const { cellsPerM, maxCo } = grids[grid];
  const system = {
    controlDict: `
application interFoam;
startFrom startTime;
startTime 0;
stopAt endTime;
endTime ${endTimeS};
deltaT 0.0001;
adjustTimeStep yes;
maxCo ${maxCo};
maxAlphaCo ${maxCo / 2};
maxDeltaT ${maxCo * 0.005};
writeControl adjustableRunTime;
writeInterval 0.5;
purgeWrite 2;
writeFormat binary;
writePrecision 12;
timePrecision 12;
functions
{
    hullLoads
    {
        type forces;
        libs ("libforces.so");
        patches (hull);
        p p;
        U U;
        rho rho;
        CofR (0 0 ${pose.cgHeightM});
        writeControl timeStep;
        writeInterval 1;
        log off;
    }
}`,
    blockMeshDict: blockMesh(cellsPerM), snappyHexMeshDict: snappy,
    surfaceFeaturesDict: 'surfaces ("hull.stl");\nincludedAngle 145;',
    fvSchemes: schemes, fvSolution: solution,
    setFieldsDict: `
defaultFieldValues (volScalarFieldValue alpha.water 0);
regions
(
    boxToCell
    {
        box (-10 -4 -3) (4 4 0);
        fieldValues (volScalarFieldValue alpha.water 1);
    }
);`,
  };
  const constant = {
    phaseProperties: 'phases (water air);\nsigma 0.072;',
    'physicalProperties.water': `viscosityModel constant;\nnu 1e-6;\nrho ${density};`,
    'physicalProperties.air': 'viscosityModel constant;\nnu 1.5e-5;\nrho 1.2;',
    momentumTransport: 'simulationType RAS;\nRAS { model kOmegaSST; turbulence on; printCoeffs on; }',
  };
  const files = { 'constant/g': dictionary('g', 'dimensions [0 1 -2 0 0 0 0];\nvalue (0 0 -9.81);', 'uniformDimensionedVectorField') };
  for (const [dir, entries] of Object.entries({ system, constant })) {
    for (const [name, body] of Object.entries(entries)) files[`${dir}/${name}`] = dictionary(name, body);
  }
  for (const [name, body] of Object.entries(initial(speedMps))) files[`0.orig/${name}`] = body;
  return files;
}
