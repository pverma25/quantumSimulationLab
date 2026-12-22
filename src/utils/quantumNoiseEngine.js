/**
 * Quantum Density-Matrix & Kraus-Channel Noise Engine
 *
 * Implements standard NISQ hardware noise channels:
 * - 1-qubit & 2-qubit Depolarizing channels
 * - Thermal Relaxation (T1 Amplitude Damping + T2 Phase Damping)
 * - Symmetric Readout (SPAM) Measurement Error
 * - Exact State Fidelity <psi|rho|psi>, Purity Tr(rho^2), and Hellinger Fidelity
 */

export const NOISE_PRESETS = [
  {
    id: "ibm_eagle",
    label: "IBM Eagle (Superconducting)",
    description: "127-qubit fixed-frequency transmon profile",
    p1: 0.0003,
    p2: 0.008,
    t1Us: 220,
    t2Us: 140,
    readoutError: 0.015,
    gateTime1qNs: 35,
    gateTime2qNs: 300,
  },
  {
    id: "ionq_aria",
    label: "IonQ Aria (Trapped-Ion)",
    description: "Long coherence trapped-ion profile",
    p1: 0.0004,
    p2: 0.004,
    t1Us: 10000,
    t2Us: 1000,
    readoutError: 0.004,
    gateTime1qNs: 135000,
    gateTime2qNs: 600000,
  },
  {
    id: "nisq_stress",
    label: "NISQ High-Noise Stress Test",
    description: "Elevated gate & readout noise for mitigation testing",
    p1: 0.01,
    p2: 0.05,
    t1Us: 35,
    t2Us: 25,
    readoutError: 0.04,
    gateTime1qNs: 50,
    gateTime2qNs: 450,
  },
  {
    id: "custom",
    label: "Custom Noise Profile",
    description: "Tune individual hardware error rates and coherence times",
    p1: 0.002,
    p2: 0.02,
    t1Us: 100,
    t2Us: 80,
    readoutError: 0.02,
    gateTime1qNs: 40,
    gateTime2qNs: 350,
  },
];

// Complex number helpers stored as Float64Arrays (re, im) for speed
const SQRT1_2 = Math.SQRT1_2;

// 2x2 unitary gate matrices [ [a_re, a_im, b_re, b_im], [c_re, c_im, d_re, d_im] ]
const SINGLE_GATES = {
  I: [1, 0, 0, 0, 0, 0, 1, 0],
  H: [SQRT1_2, 0, SQRT1_2, 0, SQRT1_2, 0, -SQRT1_2, 0],
  X: [0, 0, 1, 0, 1, 0, 0, 0],
  Y: [0, 0, 0, -1, 0, 1, 0, 0],
  Z: [1, 0, 0, 0, 0, 0, -1, 0],
  S: [1, 0, 0, 0, 0, 0, 0, 1],
  SDG: [1, 0, 0, 0, 0, 0, 0, -1],
  T: [1, 0, 0, 0, 0, 0, SQRT1_2, SQRT1_2],
  TDG: [1, 0, 0, 0, 0, 0, SQRT1_2, -SQRT1_2],
  SX: [0.5, 0.5, 0.5, -0.5, 0.5, -0.5, 0.5, 0.5],
};

function createDensityMatrix(numQubits) {
  const dim = 1 << numQubits;
  const re = new Float64Array(dim * dim);
  const im = new Float64Array(dim * dim);
  re[0] = 1.0; // |0...0><0...0|
  return { dim, re, im };
}

function cloneDensityMatrix(rho) {
  return {
    dim: rho.dim,
    re: new Float64Array(rho.re),
    im: new Float64Array(rho.im),
  };
}

// Qubit 0 is the leftmost bit in format(i, '0Nb') to match Qiskit's displayed bitstrings?
// Note: In Qiskit Statevector.from_instruction, qubit 0 is the LSB (rightmost bit).
// We follow Qiskit convention: bit 0 = qubit 0, bit (n-1) = qubit (n-1),
// and format state strings as bitstring[0..n-1] = q_{n-1}...q_0.
function applySingleQubitMatrix(rho, qubit, mat) {
  const { dim, re, im } = rho;
  const outRe = new Float64Array(dim * dim);
  const outIm = new Float64Array(dim * dim);
  const mask = 1 << qubit;

  const [a00r, a00i, a01r, a01i, a10r, a10i, a11r, a11i] = mat;

  // Step 1: temp = U * rho (left multiply on rows)
  const tmpRe = new Float64Array(dim * dim);
  const tmpIm = new Float64Array(dim * dim);

  for (let i = 0; i < dim; i++) {
    if (i & mask) continue;
    const i0 = i;
    const i1 = i | mask;
    const row0 = i0 * dim;
    const row1 = i1 * dim;
    for (let j = 0; j < dim; j++) {
      const r0r = re[row0 + j], r0i = im[row0 + j];
      const r1r = re[row1 + j], r1i = im[row1 + j];

      tmpRe[row0 + j] = a00r * r0r - a00i * r0i + (a01r * r1r - a01i * r1i);
      tmpIm[row0 + j] = a00r * r0i + a00i * r0r + (a01r * r1i + a01i * r1r);

      tmpRe[row1 + j] = a10r * r0r - a10i * r0i + (a11r * r1r - a11i * r1i);
      tmpIm[row1 + j] = a10r * r0i + a10i * r0r + (a11r * r1i + a11i * r1r);
    }
  }

  // Step 2: out = temp * U^\dagger (right multiply on columns)
  for (let i = 0; i < dim; i++) {
    const row = i * dim;
    for (let j = 0; j < dim; j++) {
      if (j & mask) continue;
      const j0 = j;
      const j1 = j | mask;
      const t0r = tmpRe[row + j0], t0i = tmpIm[row + j0];
      const t1r = tmpRe[row + j1], t1i = tmpIm[row + j1];

      // (U^\dagger)_{k, m} = conj(U_{m, k})
      // col j0: * [conj(a00), conj(a01)]^T
      outRe[row + j0] = t0r * a00r + t0i * a00i + (t1r * a01r + t1i * a01i);
      outIm[row + j0] = t0i * a00r - t0r * a00i + (t1i * a01r - t1r * a01i);

      // col j1: * [conj(a10), conj(a11)]^T
      outRe[row + j1] = t0r * a10r + t0i * a10i + (t1r * a11r + t1i * a11i);
      outIm[row + j1] = t0i * a10r - t0r * a10i + (t1i * a11r - t1r * a11i);
    }
  }

  rho.re = outRe;
  rho.im = outIm;
}

function applyTwoQubitPermutation(rho, qA, qB, isSwap) {
  const { dim, re, im } = rho;
  const outRe = new Float64Array(dim * dim);
  const outIm = new Float64Array(dim * dim);

  const perm = new Int32Array(dim);
  for (let idx = 0; idx < dim; idx++) {
    const bitA = (idx >> qA) & 1;
    const bitB = (idx >> qB) & 1;
    if (isSwap) {
      if (bitA !== bitB) {
        perm[idx] = idx ^ (1 << qA) ^ (1 << qB);
      } else {
        perm[idx] = idx;
      }
    } else {
      // CX: qA = control, qB = target
      perm[idx] = bitA === 1 ? idx ^ (1 << qB) : idx;
    }
  }

  for (let i = 0; i < dim; i++) {
    const pi = perm[i];
    const srcRow = i * dim;
    const dstRow = pi * dim;
    for (let j = 0; j < dim; j++) {
      const pj = perm[j];
      outRe[dstRow + pj] = re[srcRow + j];
      outIm[dstRow + pj] = im[srcRow + j];
    }
  }

  rho.re = outRe;
  rho.im = outIm;
}

function mixDensityMatrices(rhoA, weightA, rhoB, weightB) {
  const len = rhoA.re.length;
  for (let k = 0; k < len; k++) {
    rhoA.re[k] = weightA * rhoA.re[k] + weightB * rhoB.re[k];
    rhoA.im[k] = weightA * rhoA.im[k] + weightB * rhoB.im[k];
  }
}

function applySingleQubitDepolarizing(rho, qubit, p) {
  if (p <= 0) return;
  const clamped = Math.min(Math.max(p, 0), 1);
  const orig = cloneDensityMatrix(rho);

  const rX = cloneDensityMatrix(orig);
  applySingleQubitMatrix(rX, qubit, SINGLE_GATES.X);

  const rY = cloneDensityMatrix(orig);
  applySingleQubitMatrix(rY, qubit, SINGLE_GATES.Y);

  const rZ = cloneDensityMatrix(orig);
  applySingleQubitMatrix(rZ, qubit, SINGLE_GATES.Z);

  const w0 = 1 - (3 * clamped) / 4;
  const wp = clamped / 4;
  const len = rho.re.length;
  for (let k = 0; k < len; k++) {
    rho.re[k] = w0 * orig.re[k] + wp * (rX.re[k] + rY.re[k] + rZ.re[k]);
    rho.im[k] = w0 * orig.im[k] + wp * (rX.im[k] + rY.im[k] + rZ.im[k]);
  }
}

function applyTwoQubitDepolarizing(rho, qA, qB, p) {
  if (p <= 0) return;
  const clamped = Math.min(Math.max(p, 0), 1);
  const orig = cloneDensityMatrix(rho);
  const paulis = [SINGLE_GATES.I, SINGLE_GATES.X, SINGLE_GATES.Y, SINGLE_GATES.Z];
  const sumRe = new Float64Array(rho.re.length);
  const sumIm = new Float64Array(rho.im.length);

  for (let a = 0; a < 4; a++) {
    for (let b = 0; b < 4; b++) {
      if (a === 0 && b === 0) continue;
      const tmp = cloneDensityMatrix(orig);
      if (a !== 0) applySingleQubitMatrix(tmp, qA, paulis[a]);
      if (b !== 0) applySingleQubitMatrix(tmp, qB, paulis[b]);
      for (let k = 0; k < sumRe.length; k++) {
        sumRe[k] += tmp.re[k];
        sumIm[k] += tmp.im[k];
      }
    }
  }

  const w0 = 1 - (15 * clamped) / 16;
  const wp = clamped / 16;
  for (let k = 0; k < rho.re.length; k++) {
    rho.re[k] = w0 * orig.re[k] + wp * sumRe[k];
    rho.im[k] = w0 * orig.im[k] + wp * sumIm[k];
  }
}

function applyThermalRelaxation(rho, qubit, gateTimeNs, t1Us, t2Us) {
  if (!t1Us || !t2Us || gateTimeNs <= 0) return;
  const t1Ns = t1Us * 1000;
  const t2Ns = Math.min(t2Us * 1000, 2 * t1Ns);

  // Amplitude damping probability gamma = 1 - exp(-t / T1)
  const gamma = 1 - Math.exp(-gateTimeNs / t1Ns);
  if (gamma > 1e-9) {
    const k0 = [1, 0, 0, 0, 0, 0, Math.sqrt(1 - gamma), 0];
    const k1 = [0, 0, Math.sqrt(gamma), 0, 0, 0, 0, 0];
    const r0 = cloneDensityMatrix(rho);
    const r1 = cloneDensityMatrix(rho);
    applySingleQubitMatrix(r0, qubit, k0);
    applySingleQubitMatrix(r1, qubit, k1);
    mixDensityMatrices(r0, 1, r1, 1);
    rho.re = r0.re;
    rho.im = r0.im;
  }

  // Pure dephasing rate 1/T_phi = 1/T2 - 1/(2*T1)
  const ratePhi = Math.max(0, 1 / t2Ns - 1 / (2 * t1Ns));
  const pDe = 0.5 * (1 - Math.exp(-gateTimeNs * ratePhi));
  if (pDe > 1e-9) {
    const rZ = cloneDensityMatrix(rho);
    applySingleQubitMatrix(rZ, qubit, SINGLE_GATES.Z);
    mixDensityMatrices(rho, 1 - pDe, rZ, pDe);
  }
}

function extractProbabilities(rho) {
  const probs = new Float64Array(rho.dim);
  for (let i = 0; i < rho.dim; i++) {
    probs[i] = Math.max(0, rho.re[i * rho.dim + i]);
  }
  return probs;
}

function applyReadoutError(probs, numQubits, readoutError) {
  if (!readoutError || readoutError <= 0) return probs;
  const p = Math.min(Math.max(readoutError, 0), 0.5);
  let current = new Float64Array(probs);
  const dim = probs.length;

  // Apply tensor product of symmetric bit-flip confusion matrix [[1-p, p], [p, 1-p]] per qubit
  for (let q = 0; q < numQubits; q++) {
    const next = new Float64Array(dim);
    const mask = 1 << q;
    for (let i = 0; i < dim; i++) {
      if (i & mask) continue;
      const i0 = i;
      const i1 = i | mask;
      const p0 = current[i0];
      const p1 = current[i1];
      next[i0] = (1 - p) * p0 + p * p1;
      next[i1] = p * p0 + (1 - p) * p1;
    }
    current = next;
  }
  return current;
}

function computePurity(rho) {
  // Tr(rho^2) = sum_{i,j} |rho_{i,j}|^2 since rho is Hermitian
  let sum = 0;
  for (let k = 0; k < rho.re.length; k++) {
    sum += rho.re[k] * rho.re[k] + rho.im[k] * rho.im[k];
  }
  return Math.min(1, Math.max(0, sum));
}

function computePureStateOverlapFidelity(rhoIdeal, rhoNoisy) {
  // Since rhoIdeal = |psi><psi| is pure, Tr(rhoIdeal * rhoNoisy) = <psi|rhoNoisy|psi>
  let fid = 0;
  for (let k = 0; k < rhoIdeal.re.length; k++) {
    fid += rhoIdeal.re[k] * rhoNoisy.re[k] + rhoIdeal.im[k] * rhoNoisy.im[k];
  }
  return Math.min(1, Math.max(0, fid));
}

function computeHellingerFidelity(pIdeal, pNoisy) {
  let sum = 0;
  for (let i = 0; i < pIdeal.length; i++) {
    sum += Math.sqrt(Math.max(0, pIdeal[i]) * Math.max(0, pNoisy[i]));
  }
  return Math.min(1, Math.max(0, sum * sum));
}

function sampleCounts(probs, numQubits, shots = 1000) {
  const counts = {};
  const cdf = new Float64Array(probs.length);
  let acc = 0;
  for (let i = 0; i < probs.length; i++) {
    acc += probs[i];
    cdf[i] = acc;
  }
  for (let s = 0; s < shots; s++) {
    const r = Math.random() * acc;
    let idx = 0;
    while (idx < cdf.length - 1 && r > cdf[idx]) idx++;
    const bitstring = idx.toString(2).padStart(numQubits, "0");
    counts[bitstring] = (counts[bitstring] || 0) + 1;
  }
  return counts;
}

function probsToMap(probs, numQubits) {
  const map = {};
  for (let i = 0; i < probs.length; i++) {
    if (probs[i] > 1e-6) {
      map[i.toString(2).padStart(numQubits, "0")] = Number(probs[i].toFixed(6));
    }
  }
  return map;
}

/**
 * Simulate a circuit in Ideal and/or Noisy mode using exact density matrices.
 * @param {number} numQubits
 * @param {Record<number, Array<{type: string, target?: number}>>} circuit
 * @param {object} noiseConfig { p1, p2, t1Us, t2Us, readoutError, gateTime1qNs, gateTime2qNs, shots }
 */
export function simulateCircuitComparison(numQubits, circuit, noiseConfig) {
  if (numQubits > 6) {
    throw new Error("Local density-matrix simulator supports up to 6 qubits (2^6 = 64 basis states). Use the Python Qiskit Aer backend for 7–10 qubits.");
  }

  const shots = noiseConfig?.shots || 1000;
  const rhoIdeal = createDensityMatrix(numQubits);
  const rhoNoisy = createDensityMatrix(numQubits);

  let twoQubitGates = 0;
  let totalGates = 0;
  let maxDepth = 0;

  let maxWireLen = 0;
  for (let q = 0; q < numQubits; q++) {
    const wire = circuit[q] || [];
    if (wire.length > maxWireLen) maxWireLen = wire.length;
    const nonMeasure = wire.filter((g) => g.type !== "M").length;
    if (nonMeasure > maxDepth) maxDepth = nonMeasure;
  }

  for (let col = 0; col < maxWireLen; col++) {
    for (let q = 0; q < numQubits; q++) {
      const gate = (circuit[q] || [])[col];
      if (!gate || gate.type === "M") continue;
      totalGates++;

      if (gate.type === "CX" || gate.type === "SWAP") {
        const target = gate.target !== undefined ? gate.target : (q + 1) % numQubits;
        if (numQubits > 1 && target !== q) {
          twoQubitGates++;
          const isSwap = gate.type === "SWAP";
          applyTwoQubitPermutation(rhoIdeal, q, target, isSwap);
          applyTwoQubitPermutation(rhoNoisy, q, target, isSwap);

          applyTwoQubitDepolarizing(rhoNoisy, q, target, noiseConfig.p2);
          applyThermalRelaxation(rhoNoisy, q, noiseConfig.gateTime2qNs || 300, noiseConfig.t1Us, noiseConfig.t2Us);
          applyThermalRelaxation(rhoNoisy, target, noiseConfig.gateTime2qNs || 300, noiseConfig.t1Us, noiseConfig.t2Us);
        }
      } else if (SINGLE_GATES[gate.type]) {
        const mat = SINGLE_GATES[gate.type];
        applySingleQubitMatrix(rhoIdeal, q, mat);
        applySingleQubitMatrix(rhoNoisy, q, mat);

        applySingleQubitDepolarizing(rhoNoisy, q, noiseConfig.p1);
        applyThermalRelaxation(rhoNoisy, q, noiseConfig.gateTime1qNs || 35, noiseConfig.t1Us, noiseConfig.t2Us);
      }
    }
  }

  const idealProbsArr = extractProbabilities(rhoIdeal);
  const noisyPreReadoutArr = extractProbabilities(rhoNoisy);
  const noisyProbsArr = applyReadoutError(noisyPreReadoutArr, numQubits, noiseConfig.readoutError);

  return {
    idealProbs: probsToMap(idealProbsArr, numQubits),
    noisyProbs: probsToMap(noisyProbsArr, numQubits),
    idealCounts: sampleCounts(idealProbsArr, numQubits, shots),
    noisyCounts: sampleCounts(noisyProbsArr, numQubits, shots),
    metrics: {
      stateFidelity: computePureStateOverlapFidelity(rhoIdeal, rhoNoisy),
      hellingerFidelity: computeHellingerFidelity(idealProbsArr, noisyProbsArr),
      purity: computePurity(rhoNoisy),
      idealPurity: computePurity(rhoIdeal),
      circuitDepth: maxDepth,
      totalGates,
      twoQubitGates,
    },
  };
}
