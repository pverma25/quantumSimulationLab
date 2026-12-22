import test from "node:test";
import assert from "node:assert/strict";
import { NOISE_PRESETS, simulateCircuitComparison } from "./quantumNoiseEngine.js";

test("Ideal Bell state produces exact 50/50 |00> and |11> with unit purity", () => {
  const circuit = {
    0: [{ type: "H" }, { type: "CX", target: 1 }],
    1: [],
  };
  const zeroNoise = { p1: 0, p2: 0, t1Us: 0, t2Us: 0, readoutError: 0, shots: 500 };
  const res = simulateCircuitComparison(2, circuit, zeroNoise);

  assert.ok(Math.abs(res.idealProbs["00"] - 0.5) < 1e-6);
  assert.ok(Math.abs(res.idealProbs["11"] - 0.5) < 1e-6);
  assert.equal(res.idealProbs["01"], undefined);
  assert.equal(res.idealProbs["10"], undefined);
  assert.ok(Math.abs(res.metrics.stateFidelity - 1.0) < 1e-6);
  assert.ok(Math.abs(res.metrics.hellingerFidelity - 1.0) < 1e-6);
  assert.ok(Math.abs(res.metrics.purity - 1.0) < 1e-6);
  assert.equal(res.metrics.twoQubitGates, 1);
  assert.equal(res.metrics.totalGates, 2);
});

test("IBM Eagle and NISQ Stress profiles degrade fidelity and purity monotonically", () => {
  const circuit = {
    0: [{ type: "H" }, { type: "CX", target: 1 }, { type: "CX", target: 2 }],
    1: [],
    2: [],
  };
  const eagle = NOISE_PRESETS.find((p) => p.id === "ibm_eagle");
  const stress = NOISE_PRESETS.find((p) => p.id === "nisq_stress");

  const resEagle = simulateCircuitComparison(3, circuit, eagle);
  const resStress = simulateCircuitComparison(3, circuit, stress);

  assert.ok(resEagle.metrics.stateFidelity < 1.0 && resEagle.metrics.stateFidelity > 0.9);
  assert.ok(resStress.metrics.stateFidelity < resEagle.metrics.stateFidelity);
  assert.ok(resStress.metrics.purity < resEagle.metrics.purity);
  assert.ok(resStress.noisyProbs["001"] > 0 || resStress.noisyProbs["010"] > 0);
});

test("Symmetric readout error flips |0> with exact probability p", () => {
  const circuit = { 0: [{ type: "I" }] };
  const res = simulateCircuitComparison(1, circuit, {
    p1: 0, p2: 0, t1Us: 0, t2Us: 0, readoutError: 0.05,
  });

  assert.ok(Math.abs(res.idealProbs["0"] - 1.0) < 1e-6);
  assert.ok(Math.abs(res.noisyProbs["0"] - 0.95) < 1e-6);
  assert.ok(Math.abs(res.noisyProbs["1"] - 0.05) < 1e-6);
});

test("Thermal relaxation T1 causes |1> -> |0> energy decay while conserving probability", () => {
  const circuit = { 0: [{ type: "X" }] };
  const res = simulateCircuitComparison(1, circuit, {
    p1: 0, p2: 0, t1Us: 1, t2Us: 1, readoutError: 0, gateTime1qNs: 500,
  });

  assert.ok(res.noisyProbs["0"] > 0.3, "Expected significant T1 decay into |0>");
  const totalProb = (res.noisyProbs["0"] || 0) + (res.noisyProbs["1"] || 0);
  assert.ok(Math.abs(totalProb - 1.0) < 1e-5);
});

test("Enforces 6-qubit local density-matrix limit with descriptive error", () => {
  assert.throws(
    () => simulateCircuitComparison(7, { 0: [{ type: "H" }] }, NOISE_PRESETS[0]),
    /6 qubits/i
  );
});
