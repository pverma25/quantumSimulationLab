# Quantum Hardware Noise Modeling — Architecture & Reference

This document explains how **Ideal**, **Noisy (Hardware Test)**, and **Ideal vs. Noisy Comparison** simulations work in the **DRDO Quantum Simulation Lab** (`CircuitSimulatorPage`), both in the browser and across the Python backends (**Qiskit Aer**, **PennyLane**, and **Cirq**).

---

## 1. Simulation Modes (`CircuitSimulatorPage.jsx`)

The Circuit Simulator separates noiseless ideal execution from hardware noise testing using three explicit modes:

1. **Ideal (Noiseless)**
   - Runs pure statevector / noiseless shot-based simulation (`AerSimulator()`, `qml.device("default.qubit")`, or `cirq.Simulator()`).
   - Produces ideal circuit diagrams, measurement histograms, and exact pre-measurement state probabilities.
2. **Noisy (Hardware Test)**
   - Enables the **Hardware Noise Model** configurator so researchers can test circuits under realistic NISQ noise profiles.
   - Injects 1-qubit gate errors, 2-qubit gate errors, thermal relaxation ($T_1$/$T_2$), and readout measurement errors into both the generated Python code and the local density-matrix engine.
3. **Ideal vs. Noisy**
   - Runs the circuit **both noiselessly and with the active noise profile** to quantify how hardware imperfections degrade the quantum state, displaying side-by-side basis state probability bars and fidelity metrics in `NoiseComparisonPanel.jsx`.

---

## 2. Hardware Noise Presets

Defined in `src/utils/quantumNoiseEngine.js` (`NOISE_PRESETS`):

| Preset | 1Q Error ($p_1$) | 2Q Error ($p_2$) | $T_1$ ($\mu\text{s}$) | $T_2$ ($\mu\text{s}$) | Readout Error ($p_{\text{ro}}$) | Typical Platform |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **IBM Eagle (Superconducting)** | `0.03%` | `0.80%` | `220` | `140` | `1.50%` | Fixed-frequency transmon |
| **IonQ Aria (Trapped-Ion)** | `0.04%` | `0.40%` | `10,000` | `1,000` | `0.40%` | Long-coherence trapped ion |
| **NISQ High-Noise Stress Test** | `1.00%` | `5.00%` | `35` | `25` | `4.00%` | Stress-testing & mitigation |
| **Custom Noise Profile** | Tunable | Tunable | Tunable | Tunable | Tunable | User-defined sliders |

---

## 3. Mathematical Formulation (`src/utils/quantumNoiseEngine.js`)

When comparing Ideal vs. Noisy behavior (or when the Python backend is offline), the platform runs an exact $2^n \times 2^n$ complex **density-matrix simulator** ($\rho$) in column-by-column circuit order (up to 6 qubits locally; 7–10 qubits run on the Qiskit Aer Python backend).

### 3.1 Unitary Evolution
Every ideal gate $U$ updates the density matrix via:
$$\rho \mapsto U \rho U^\dagger$$

### 3.2 Depolarizing Channels
- **1-Qubit Depolarizing Channel** (applied after each 1-qubit gate with error rate $p_1$):
  $$\mathcal{E}_1(\rho) = \left(1 - \frac{3p_1}{4}\right)\rho + \frac{p_1}{4}\left(X\rho X + Y\rho Y + Z\rho Z\right)$$
- **2-Qubit Depolarizing Channel** (applied after each `CX` or `SWAP` gate with error rate $p_2$):
  $$\mathcal{E}_2(\rho) = \left(1 - \frac{15p_2}{16}\right)\rho + \frac{p_2}{16}\sum_{(P_a, P_b) \neq (I, I)} (P_a \otimes P_b)\rho(P_a \otimes P_b)$$

### 3.3 Thermal Relaxation ($T_1$ Energy Decay & $T_2$ Pure Dephasing)
Given gate duration $t_{\text{gate}}$ (ns) and coherence times $T_1, T_2$ (converted to ns, clamping $T_2 \le 2T_1$):

1. **Amplitude Damping ($T_1$ decay $|1\rangle \to |0\rangle$)** with $\gamma = 1 - e^{-t_{\text{gate}}/T_1}$:
   $$K_0 = \begin{pmatrix} 1 & 0 \\ 0 & \sqrt{1 - \gamma} \end{pmatrix}, \quad K_1 = \begin{pmatrix} 0 & \sqrt{\gamma} \\ 0 & 0 \end{pmatrix}$$
   $$\rho \mapsto K_0 \rho K_0^\dagger + K_1 \rho K_1^\dagger$$

2. **Pure Dephasing ($T_\phi$)** with $\frac{1}{T_\phi} = \max\left(0, \frac{1}{T_2} - \frac{1}{2T_1}\right)$ and $p_{\text{de}} = \frac{1}{2}\left(1 - e^{-t_{\text{gate}}/T_\phi}\right)$:
   $$\rho \mapsto (1 - p_{\text{de}})\rho + p_{\text{de}} Z\rho Z$$

### 3.4 Readout (SPAM) Measurement Error
Classical bit-flip readout noise with probability $p_{\text{ro}}$ is applied per qubit to the measurement probability vector using the symmetric $2 \times 2$ confusion matrix:
$$M = \begin{pmatrix} 1 - p_{\text{ro}} & p_{\text{ro}} \\ p_{\text{ro}} & 1 - p_{\text{ro}} \end{pmatrix}$$

### 3.5 Quantitative Metrics (`NoiseComparisonPanel.jsx`)
- **State Fidelity**: $F(\psi_{\text{ideal}}, \rho_{\text{noisy}}) = \text{Tr}(\rho_{\text{ideal}}\rho_{\text{noisy}}) = \langle \psi_{\text{ideal}} | \rho_{\text{noisy}} | \psi_{\text{ideal}} \rangle$
- **Hellinger Fidelity** (classical measurement distribution overlap): $H(P_{\text{ideal}}, P_{\text{noisy}}) = \left(\sum_x \sqrt{P_{\text{ideal}}(x) P_{\text{noisy}}(x)}\right)^2$
- **Purity**: $\text{Tr}(\rho_{\text{noisy}}^2) \in [1/2^n, 1]$ (equals $1$ for pure ideal states and drops as noise mixes the state)
- **Circuit Depth & 2-Qubit Gate Count**: Tracks circuit depth and `CX`/`SWAP` count, since 2-qubit gates dominate NISQ error accumulation.

---

## 4. Python Backend Code Generation

When running in **Noisy** or **Ideal vs. Noisy** mode, `generateCode()` in `CircuitSimulatorPage.jsx` emits framework-native noise code for the selected backend:

- **Qiskit Aer**: Imports `NoiseModel`, `depolarizing_error`, `thermal_relaxation_error`, and `ReadoutError` from `qiskit_aer.noise`, attaches errors to 1-qubit gates, 2-qubit gates (`cx`, `swap`), and measurements, and runs `AerSimulator(noise_model=noise_model)`.
- **PennyLane**: Switches device to `qml.device("default.mixed", ...)` and inserts `qml.DepolarizingChannel` after gates plus `qml.BitFlip` before `qml.counts()`.
- **Cirq**: Switches to `cirq.DensityMatrixSimulator()` and appends `cirq.depolarize(...)` after gates plus `cirq.bit_flip(...)` before measurement.

---

## 5. Running the Noise Engine Unit Tests

A standalone Node test suite (`src/utils/quantumNoiseEngine.test.js`) verifies ideal Bell states, monotonic fidelity degradation across presets, exact readout bit-flip math, $T_1$ decay probability conservation, and the 6-qubit local density-matrix limit:

```bash
node --test src/utils/quantumNoiseEngine.test.js
```
