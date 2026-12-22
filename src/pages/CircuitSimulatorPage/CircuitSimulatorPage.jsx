import React, { useState } from "react";
import {
  DndContext,
  DragOverlay,
  useDraggable,
  useDroppable,
  closestCenter,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import Button from "../../components/Button/Button";
import { useAITutor } from "../../context/AITutorContext";
import { exportCircuitToQasm, importCircuitFromQasm } from "../../services/api";
import StateProbabilityHeatmap from "../../components/StateProbabilityHeatmap/StateProbabilityHeatmap";
import NoiseComparisonPanel from "../../components/NoiseComparisonPanel/NoiseComparisonPanel";
import { NOISE_PRESETS, simulateCircuitComparison } from "../../utils/quantumNoiseEngine";

const GATES = [
  { type: "I", label: "I (Spacer)", short: "I", color: "bg-[var(--color-app-surface-hover)] text-[var(--color-app-text-muted)] border-[var(--color-app-border)] border-dashed" },
  { type: "H", label: "H", short: "H", color: "bg-[var(--color-app-primary)]/12 text-[var(--color-app-primary)] border-[var(--color-app-primary)]/50" },
  { type: "X", label: "X", short: "X", color: "bg-[var(--color-app-error)]/12 text-[var(--color-app-error)] border-[var(--color-app-error)]/50" },
  { type: "Y", label: "Y", short: "Y", color: "bg-[var(--color-app-success)]/12 text-[var(--color-app-success)] border-[var(--color-app-success)]/50" },
  { type: "Z", label: "Z", short: "Z", color: "bg-[var(--color-app-accent)]/12 text-[var(--color-app-accent)] border-[var(--color-app-accent)]/50" },
  { type: "S", label: "S", short: "S", color: "bg-[var(--color-app-warning)]/12 text-[var(--color-app-warning)] border-[var(--color-app-warning)]/50" },
  { type: "T", label: "T", short: "T", color: "bg-[var(--color-app-primary)]/18 text-[var(--color-app-primary)] border-[var(--color-app-primary)]/60" },
  { type: "SX", label: "√X", short: "√X", color: "bg-[var(--color-app-error)]/10 text-[var(--color-app-error)] border-[var(--color-app-error)]/40" },
  { type: "SDG", label: "S†", short: "S†", color: "bg-[var(--color-app-warning)]/10 text-[var(--color-app-warning)] border-[var(--color-app-warning)]/40" },
  { type: "TDG", label: "T†", short: "T†", color: "bg-[var(--color-app-accent)]/10 text-[var(--color-app-accent)] border-[var(--color-app-accent)]/40" },
  { type: "CX", label: "CX", short: "CX", color: "bg-[var(--color-app-primary)]/15 text-[var(--color-app-primary)] border-[var(--color-app-primary)]/60" },
  { type: "SWAP", label: "SWAP", short: "SWAP", color: "bg-[var(--color-app-accent)]/15 text-[var(--color-app-accent)] border-[var(--color-app-accent)]/60" },
  { type: "M", label: "Measure", short: "M", color: "bg-[var(--color-app-surface-alt)] text-[var(--color-app-text-main)] border-[var(--color-app-card-hover-border)]" },
];

const BACKENDS = [
  { id: "qiskit", label: "Qiskit Aer", color: "text-[#6929c4]" },
  { id: "pennylane", label: "PennyLane", color: "text-[#1a9c8e]" },
  { id: "cirq", label: "Cirq", color: "text-[#f28c28]" },
];

/** Builds executable Python for the chosen backend from the shared gate-wire model. */
function generateCode(backend, numQubits, circuit, hasMeasureGate, noiseConfig = null) {
  if (backend === "pennylane") return generatePennyLaneCode(numQubits, circuit, noiseConfig);
  if (backend === "cirq") return generateCirqCode(numQubits, circuit, noiseConfig);
  return generateQiskitCode(numQubits, circuit, hasMeasureGate, noiseConfig);
}

function generateQiskitCode(numQubits, circuit, hasMeasureGate, noiseConfig = null) {
  let pyCode = `from qiskit import QuantumCircuit, transpile\n`;
  pyCode += `from qiskit_aer import AerSimulator\n`;
  if (noiseConfig) {
    pyCode += `from qiskit_aer.noise import NoiseModel, depolarizing_error, thermal_relaxation_error, ReadoutError\n`;
  }
  pyCode += `from qiskit.quantum_info import Statevector\n`;
  pyCode += `import json, numpy as np\n\n`;

  pyCode += `qc_state = QuantumCircuit(${numQubits})\n`;
  pyCode += hasMeasureGate
    ? `qc = QuantumCircuit(${numQubits}, ${numQubits})\n`
    : `qc = QuantumCircuit(${numQubits})\n`;

  for (let q = 0; q < numQubits; q++) {
    (circuit[q] || []).forEach((gate) => {
      if (gate.type === "CX" || gate.type === "SWAP") {
        let target = gate.target !== undefined ? gate.target : (q + 1) % numQubits;
        if (numQubits > 1) {
          pyCode += `qc.${gate.type.toLowerCase()}(${q}, ${target})\n`;
          pyCode += `qc_state.${gate.type.toLowerCase()}(${q}, ${target})\n`;
        } else pyCode += `# ${gate.type.toLowerCase()} skipped (only 1 qubit available)\n`;
      } else if (gate.type === "I") {
        pyCode += `qc.id(${q})\nqc_state.id(${q})\n`;
      } else if (gate.type === "M") {
        pyCode += `qc.measure(${q}, ${q})\n`;
      } else {
        pyCode += `qc.${gate.type.toLowerCase()}(${q})\nqc_state.${gate.type.toLowerCase()}(${q})\n`;
      }
    });
  }

  if (!hasMeasureGate) pyCode += `\nqc.measure_all()\n`;

  pyCode += `
from qiskit.visualization import circuit_drawer, plot_histogram
import matplotlib.pyplot as plt

fig = circuit_drawer(qc, output='mpl')
display(fig)
plt.close(fig)

${noiseConfig ? `# ─── Realistic Hardware Noise Model (${noiseConfig.label || "Custom"}) ───
noise_model = NoiseModel()
err_1q = depolarizing_error(${noiseConfig.p1}, 1)
err_2q = depolarizing_error(${noiseConfig.p2}, 2)
noise_model.add_all_qubit_quantum_error(err_1q, ['h', 'x', 'y', 'z', 's', 't', 'sx', 'sdg', 'tdg', 'id'])
noise_model.add_all_qubit_quantum_error(err_2q, ['cx', 'swap'])
${noiseConfig.t1Us && noiseConfig.t2Us ? `t1_ns, t2_ns = ${noiseConfig.t1Us}e3, min(${noiseConfig.t2Us}e3, 2 * ${noiseConfig.t1Us}e3)
noise_model.add_all_qubit_quantum_error(thermal_relaxation_error(t1_ns, t2_ns, ${noiseConfig.gateTime1qNs || 35}), ['h', 'x', 'y', 'z', 's', 't', 'sx', 'sdg', 'tdg'])` : ""}
${noiseConfig.readoutError > 0 ? `p_ro = ${noiseConfig.readoutError}
noise_model.add_all_qubit_readout_error(ReadoutError([[1 - p_ro, p_ro], [p_ro, 1 - p_ro]]))` : ""}
simulator = AerSimulator(noise_model=noise_model)
` : `simulator = AerSimulator()`}
compiled = transpile(qc, simulator)
job = simulator.run(compiled, shots=1000)
counts = job.result().get_counts()

fig2 = plot_histogram(counts)
display(fig2)
plt.close(fig2)

# Exact (pre-measurement) state probabilities, for the interactive heatmap
sv = Statevector.from_instruction(qc_state)
probs = np.abs(sv.data) ** 2
prob_map = {format(i, '0${numQubits}b'): float(p) for i, p in enumerate(probs) if p > 1e-6}
print("STATE_PROBS=" + json.dumps(prob_map))
`;
  return pyCode;
}

const PENNYLANE_GATE_MAP = {
  H: "Hadamard", X: "PauliX", Y: "PauliY", Z: "PauliZ", S: "S", T: "T", SX: "SX", I: "Identity",
};

function generatePennyLaneCode(numQubits, circuit, noiseConfig = null) {
  let py = `import pennylane as qml\nimport matplotlib.pyplot as plt\n\n`;
  const devName = noiseConfig ? "default.mixed" : "default.qubit";
  py += `dev = qml.device("${devName}", wires=${numQubits}, shots=1000)\n\n`;
  py += `@qml.qnode(dev)\ndef circuit():\n`;

  let bodyLines = [];
  for (let q = 0; q < numQubits; q++) {
    (circuit[q] || []).forEach((gate) => {
      if (gate.type === "M" || gate.type === "I") return; // measurement is implicit; identity is a no-op for state
      if (gate.type === "CX") {
        const target = gate.target !== undefined ? gate.target : (q + 1) % numQubits;
        if (numQubits > 1 && target !== q) {
          bodyLines.push(`    qml.CNOT(wires=[${q}, ${target}])`);
          if (noiseConfig && noiseConfig.p2 > 0) {
            bodyLines.push(`    qml.DepolarizingChannel(${noiseConfig.p2}, wires=${q})`);
            bodyLines.push(`    qml.DepolarizingChannel(${noiseConfig.p2}, wires=${target})`);
          }
        }
      } else if (gate.type === "SWAP") {
        const target = gate.target !== undefined ? gate.target : (q + 1) % numQubits;
        if (numQubits > 1 && target !== q) {
          bodyLines.push(`    qml.SWAP(wires=[${q}, ${target}])`);
          if (noiseConfig && noiseConfig.p2 > 0) {
            bodyLines.push(`    qml.DepolarizingChannel(${noiseConfig.p2}, wires=${q})`);
            bodyLines.push(`    qml.DepolarizingChannel(${noiseConfig.p2}, wires=${target})`);
          }
        }
      } else if (gate.type === "SDG") {
        bodyLines.push(`    qml.adjoint(qml.S)(wires=${q})`);
        if (noiseConfig && noiseConfig.p1 > 0) bodyLines.push(`    qml.DepolarizingChannel(${noiseConfig.p1}, wires=${q})`);
      } else if (gate.type === "TDG") {
        bodyLines.push(`    qml.adjoint(qml.T)(wires=${q})`);
        if (noiseConfig && noiseConfig.p1 > 0) bodyLines.push(`    qml.DepolarizingChannel(${noiseConfig.p1}, wires=${q})`);
      } else if (PENNYLANE_GATE_MAP[gate.type]) {
        bodyLines.push(`    qml.${PENNYLANE_GATE_MAP[gate.type]}(wires=${q})`);
        if (noiseConfig && noiseConfig.p1 > 0) bodyLines.push(`    qml.DepolarizingChannel(${noiseConfig.p1}, wires=${q})`);
      }
    });
  }
  if (noiseConfig && noiseConfig.readoutError > 0) {
    for (let q = 0; q < numQubits; q++) {
      bodyLines.push(`    qml.BitFlip(${noiseConfig.readoutError}, wires=${q})`);
    }
  }
  if (bodyLines.length === 0) bodyLines.push(`    qml.Identity(wires=0)`);
  py += bodyLines.join("\n") + "\n";
  py += `    return qml.counts()\n\n`;

  py += `fig, ax = qml.draw_mpl(circuit)()\ndisplay(fig)\nplt.close(fig)\n\n`;
  py += `counts = circuit()\nlabels = [f"|{k}⟩" for k in counts.keys()]\n`;
  py += `fig2, ax2 = plt.subplots()\nax2.bar(labels, counts.values(), color="#1a9c8e")\n`;
  py += `ax2.set_ylabel("Counts")\nax2.set_title("PennyLane — default.qubit (1000 shots)")\n`;
  py += `plt.xticks(rotation=45)\ndisplay(fig2)\nplt.close(fig2)\n`;
  return py;
}

const CIRQ_GATE_MAP = {
  H: "H", X: "X", Y: "Y", Z: "Z", S: "S", T: "T",
};

function generateCirqCode(numQubits, circuit, noiseConfig = null) {
  let py = `import cirq\nimport matplotlib.pyplot as plt\n\n`;
  py += `qubits = cirq.LineQubit.range(${numQubits})\ncircuit = cirq.Circuit()\n`;

  for (let q = 0; q < numQubits; q++) {
    (circuit[q] || []).forEach((gate) => {
      if (gate.type === "M" || gate.type === "I") return;
      if (gate.type === "CX") {
        const target = gate.target !== undefined ? gate.target : (q + 1) % numQubits;
        if (numQubits > 1 && target !== q) {
          py += `circuit.append(cirq.CNOT(qubits[${q}], qubits[${target}]))\n`;
          if (noiseConfig && noiseConfig.p2 > 0) py += `circuit.append(cirq.depolarize(${noiseConfig.p2}).on_each(qubits[${q}], qubits[${target}]))\n`;
        }
      } else if (gate.type === "SWAP") {
        const target = gate.target !== undefined ? gate.target : (q + 1) % numQubits;
        if (numQubits > 1 && target !== q) {
          py += `circuit.append(cirq.SWAP(qubits[${q}], qubits[${target}]))\n`;
          if (noiseConfig && noiseConfig.p2 > 0) py += `circuit.append(cirq.depolarize(${noiseConfig.p2}).on_each(qubits[${q}], qubits[${target}]))\n`;
        }
      } else if (gate.type === "SX") {
        py += `circuit.append((cirq.X**0.5)(qubits[${q}]))\n`;
        if (noiseConfig && noiseConfig.p1 > 0) py += `circuit.append(cirq.depolarize(${noiseConfig.p1}).on(qubits[${q}]))\n`;
      } else if (gate.type === "SDG") {
        py += `circuit.append((cirq.S**-1)(qubits[${q}]))\n`;
        if (noiseConfig && noiseConfig.p1 > 0) py += `circuit.append(cirq.depolarize(${noiseConfig.p1}).on(qubits[${q}]))\n`;
      } else if (gate.type === "TDG") {
        py += `circuit.append((cirq.T**-1)(qubits[${q}]))\n`;
        if (noiseConfig && noiseConfig.p1 > 0) py += `circuit.append(cirq.depolarize(${noiseConfig.p1}).on(qubits[${q}]))\n`;
      } else if (CIRQ_GATE_MAP[gate.type]) {
        py += `circuit.append(cirq.${CIRQ_GATE_MAP[gate.type]}(qubits[${q}]))\n`;
        if (noiseConfig && noiseConfig.p1 > 0) py += `circuit.append(cirq.depolarize(${noiseConfig.p1}).on(qubits[${q}]))\n`;
      }
    });
  }
  if (noiseConfig && noiseConfig.readoutError > 0) {
    py += `circuit.append(cirq.bit_flip(${noiseConfig.readoutError}).on_each(*qubits))\n`;
  }

  py += `circuit.append(cirq.measure(*qubits, key="result"))\n\n`;
  py += `fig, ax = plt.subplots(figsize=(max(6, ${numQubits}), 2))\n`;
  py += `ax.text(0.01, 0.5, str(circuit), fontfamily="monospace", fontsize=10, va="center")\n`;
  py += `ax.axis("off")\ndisplay(fig)\nplt.close(fig)\n\n`;
  py += `simulator = ${noiseConfig ? "cirq.DensityMatrixSimulator()" : "cirq.Simulator()"}\nresult = simulator.run(circuit, repetitions=1000)\n`;
  py += `hist = result.histogram(key="result")\n`;
  py += `labels = [f"|{format(k, '0${numQubits}b')}⟩" for k in hist.keys()]\n`;
  py += `fig2, ax2 = plt.subplots()\nax2.bar(labels, hist.values(), color="#f28c28")\n`;
  py += `ax2.set_ylabel("Counts")\nax2.set_title("Cirq — Simulator (1000 shots)")\n`;
  py += `plt.xticks(rotation=45)\ndisplay(fig2)\nplt.close(fig2)\n`;
  return py;
}

function DraggableGate({ gate }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `palette-${gate.type}`,
    data: { type: gate.type, label: gate.label, color: gate.color },
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={`h-12 w-12 flex items-center justify-center rounded-lg border font-mono font-bold cursor-grab active:cursor-grabbing ${gate.color}`}
    >
      {gate.label}
    </div>
  );
}

function WireDroppable({ wireIndex, gates, onRemove, onUpdate, numQubits }) {
  const { isOver, setNodeRef } = useDroppable({
    id: `wire-${wireIndex}`,
  });

  return (
    <div className="flex items-center gap-4 w-full h-16 group relative">
      <div className="font-mono tabular-nums text-xs font-bold text-[var(--color-app-text-muted)] w-12">
        q[{wireIndex}]
      </div>
      
      {/* The Droppable Wire Area */}
      <div
        ref={setNodeRef}
        className={`flex-1 h-full relative flex items-center px-4 rounded-lg transition-colors border-2 border-dashed ${
          isOver ? "bg-[var(--color-app-primary)]/10 border-[var(--color-app-primary)]" : "bg-transparent border-transparent hover:border-[var(--color-app-border)]"
        }`}
      >
        {/* The literal wire line */}
        <div className="absolute left-0 right-0 h-[2px] bg-[var(--color-app-border-light)] top-1/2 -translate-y-1/2 -z-10" />

        {/* Gates on the wire */}
        <div className="flex gap-2 relative z-10 overflow-x-auto w-full custom-scrollbar items-center">
          {gates.map((g, i) => (
            <div
              key={i}
              className={`h-12 w-16 shrink-0 flex flex-col items-center justify-center rounded-lg border hover:scale-105 transition-transform relative group/gate ${g.color}`}
            >
              <div 
                className="absolute top-0 right-0 -mt-2 -mr-2 bg-[var(--color-app-error)] text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] opacity-0 group-hover/gate:opacity-100 cursor-pointer z-20"
                onClick={(e) => { e.stopPropagation(); onRemove(wireIndex, i); }}
              >✕</div>
              <span className="font-mono font-bold text-sm">{g.short || g.label}</span>
              {(g.type === "CX" || g.type === "SWAP") && (
                <select 
                  className="text-[10px] bg-[var(--color-app-surface)] mt-0.5 border border-[var(--color-app-border)] rounded px-1 outline-none text-[var(--color-app-primary)] font-mono tabular-nums cursor-pointer"
                  value={g.target !== undefined ? g.target : ((wireIndex + 1) % numQubits)}
                  onChange={(e) => onUpdate(wireIndex, i, { ...g, target: parseInt(e.target.value) })}
                >
                  {Array.from({ length: numQubits }).map((_, targetIdx) => (
                    targetIdx !== wireIndex && (
                      <option key={targetIdx} value={targetIdx} className="bg-[var(--color-app-surface)]">
                        → q[{targetIdx}]
                      </option>
                    )
                  ))}
                </select>
              )}
            </div>
          ))}
          {gates.length === 0 && !isOver && (
            <div className="text-[10px] text-[var(--color-app-text-muted)] italic opacity-0 group-hover:opacity-100 transition-opacity absolute left-4 pointer-events-none">
              Drag gates here...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CircuitSimulatorPage() {
  const [numQubits, setNumQubits] = useState(3);
  const [circuit, setCircuit] = useState({ 0: [], 1: [], 2: [] });
  const [activeDragItem, setActiveDragItem] = useState(null);
  const [backend, setBackend] = useState("qiskit");

  const [outputPython, setOutputPython] = useState("");
  const [simResult, setSimResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [compareResults, setCompareResults] = useState(null);
  const [comparing, setComparing] = useState(false);
  const { openTutor } = useAITutor();
  const [qasmModal, setQasmModal] = useState(null); // { mode: "export"|"import", text }
  const [qasmError, setQasmError] = useState(null);
  const [stateProbs, setStateProbs] = useState(null);

  // Separate Ideal vs. Noisy (Hardware Test) Simulation Modes
  const [simMode, setSimMode] = useState("ideal"); // "ideal" | "noisy" | "compare"
  const [noisePresetId, setNoisePresetId] = useState("ibm_eagle");
  const [noiseParams, setNoiseParams] = useState(() => ({ ...NOISE_PRESETS[0] }));
  const [noiseComparison, setNoiseComparison] = useState(null);

  const handleNoisePresetChange = (presetId) => {
    setNoisePresetId(presetId);
    const found = NOISE_PRESETS.find((p) => p.id === presetId);
    if (found) setNoiseParams({ ...found });
  };

  const updateNoiseParam = (key, value) => {
    setNoisePresetId("custom");
    setNoiseParams((prev) => ({
      ...prev,
      id: "custom",
      label: "Custom Noise Profile",
      [key]: value,
    }));
  };

  const handleDragStart = (event) => {
    setActiveDragItem(event.active.data.current);
  };

  const handleDragEnd = (event) => {
    setActiveDragItem(null);
    const { over, active } = event;
    
    if (over && over.id.toString().startsWith("wire-")) {
      const wireIndex = parseInt(over.id.split("-")[1], 10);
      const gateData = active.data.current;
      
      setCircuit((prev) => ({
        ...prev,
        [wireIndex]: [...(prev[wireIndex] || []), gateData],
      }));
    }
  };

  const removeGate = (wireIndex, gateIndex) => {
    setCircuit((prev) => {
      const newWire = [...prev[wireIndex]];
      newWire.splice(gateIndex, 1);
      return { ...prev, [wireIndex]: newWire };
    });
  };

  const updateGate = (wireIndex, gateIndex, newGateData) => {
    setCircuit((prev) => {
      const newWire = [...prev[wireIndex]];
      newWire[gateIndex] = newGateData;
      return { ...prev, [wireIndex]: newWire };
    });
  };

  const handleQubitChange = (e) => {
    let val = parseInt(e.target.value);
    if (isNaN(val) || val < 1) val = 1;
    if (val > 10) val = 10;
    
    setCircuit((prev) => {
      const fresh = { ...prev };
      // add new wires
      for (let i = 0; i < val; i++) {
        if (!fresh[i]) fresh[i] = [];
      }
      // remove extra wires
      for (let i = val; i < 15; i++) {
        delete fresh[i];
      }
      return fresh;
    });
    setNumQubits(val);
  };

  const clearCircuit = () => {
    const fresh = {};
    for (let i = 0; i < numQubits; i++) fresh[i] = [];
    setCircuit(fresh);
    setSimResult(null);
    setOutputPython("");
    setCompareResults(null);
    setStateProbs(null);
    setNoiseComparison(null);
  };

  const hasMeasureGate = () => {
    for (let q = 0; q < numQubits; q++) {
      if (circuit[q] && circuit[q].some((g) => g.type === "M")) return true;
    }
    return false;
  };

  const runSimulation = async () => {
    setLoading(true);
    setSimResult(null);
    setCompareResults(null);
    setStateProbs(null);
    setNoiseComparison(null);

    const activeNoise = simMode === "ideal" ? null : noiseParams;
    const pyCode = generateCode(backend, numQubits, circuit, hasMeasureGate(), activeNoise);

    let localComp = null;
    if (numQubits <= 6) {
      try {
        localComp = simulateCircuitComparison(
          numQubits,
          circuit,
          activeNoise || { p1: 0, p2: 0, t1Us: 0, t2Us: 0, readoutError: 0, shots: 1000 }
        );
        if (simMode !== "ideal") {
          setNoiseComparison(localComp);
        }
      } catch (localErr) {
        console.warn("Local density-matrix preview skipped:", localErr.message);
      }
    }

    try {
      const { runSandboxCode } = await import("../../services/api");
      const data = await runSandboxCode({ code: pyCode });

      const probsMatch = data.console?.match(/STATE_PROBS=(\{.*\})/);
      if (probsMatch) {
        try {
          setStateProbs(JSON.parse(probsMatch[1]));
        } catch (e) { /* ignore parse failure */ }
        data.console = data.console.replace(/STATE_PROBS=\{.*\}\n?/, "");
      }

      setSimResult(data);
    } catch (err) {
      console.error(err);
      if (localComp) {
        setStateProbs(simMode === "noisy" ? localComp.noisyProbs : localComp.idealProbs);
        setSimResult({
          images: [],
          console: `Backend offline — executed via local Density-Matrix Engine (${simMode.toUpperCase()} mode).`,
        });
      } else {
        setSimResult({ errorText: "Failed to connect to simulation backend." });
      }
    }

    setOutputPython(pyCode);
    setLoading(false);
  };

  const runComparison = async () => {
    setComparing(true);
    setSimResult(null);
    setCompareResults(null);

    const { runSandboxCode } = await import("../../services/api");
    const results = {};
    for (const b of BACKENDS) {
      const code = generateCode(b.id, numQubits, circuit, hasMeasureGate());
      try {
        // eslint-disable-next-line no-await-in-loop
        const data = await runSandboxCode({ code });
        results[b.id] = data;
      } catch (err) {
        results[b.id] = { errorText: "Execution failed." };
      }
    }
    setCompareResults(results);
    setComparing(false);
  };

  const flattenGates = () => {
    const gates = [];
    for (let q = 0; q < numQubits; q++) {
      (circuit[q] || []).forEach((g) => gates.push({ type: g.type, qubit: q, target: g.target }));
    }
    return gates;
  };

  const handleExportQasm = async () => {
    setQasmError(null);
    try {
      const { qasm } = await exportCircuitToQasm(numQubits, flattenGates());
      setQasmModal({ mode: "export", text: qasm });
    } catch (err) {
      setQasmError("Failed to export QASM.");
    }
  };

  const handleImportQasm = async (qasmText) => {
    setQasmError(null);
    try {
      const { numQubits: n, gates } = await importCircuitFromQasm(qasmText);
      const fresh = {};
      for (let i = 0; i < n; i++) fresh[i] = [];
      gates.forEach((g) => {
        const gateDef = GATES.find((gd) => gd.type === g.type) || { type: g.type, label: g.type, short: g.type, color: "bg-[var(--color-app-surface-hover)] text-[var(--color-app-text-muted)] border-[var(--color-app-border)]" };
        fresh[g.qubit].push({ ...gateDef, target: g.target });
      });
      setNumQubits(n);
      setCircuit(fresh);
      setQasmModal(null);
    } catch (err) {
      setQasmError(err?.response?.data?.error || "Invalid QASM — could not parse.");
    }
  };

  return (
    <div className="flex h-[calc(100vh-60px)] w-full flex-col bg-[var(--color-app-base)] text-[var(--color-app-text-main)]">
      
      {/* Header */}
      <div className="flex items-center justify-between bg-[var(--color-app-surface)] px-8 py-4 border-b border-[var(--color-app-border)]">
        <div>
          <h1 className="font-editorial text-lg font-bold flex items-center gap-3 text-[var(--color-app-text-main)]">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--color-app-primary)]">
              <svg className="h-4 w-4 text-[var(--color-app-base)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
              </svg>
            </div>
            Drag-and-Drop Circuit Simulator
          </h1>
          <p className="text-xs text-[var(--color-app-text-muted)] mt-1 ml-11">
            Build quantum circuits visually and simulate them on the fly.
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          <select
            value={backend}
            onChange={(e) => setBackend(e.target.value)}
            className="px-3 py-2 text-xs font-bold rounded-lg border border-[var(--color-app-border)] bg-[var(--color-app-surface)] outline-none focus:border-[var(--color-app-primary)] cursor-pointer"
            title="Simulation backend"
          >
            {BACKENDS.map((b) => (
              <option key={b.id} value={b.id}>{b.label}</option>
            ))}
          </select>
          <Button variant="outline" onClick={clearCircuit}>Clear</Button>
          <Button variant="outline" onClick={handleExportQasm}>↓ Export QASM</Button>
          <Button variant="outline" onClick={() => setQasmModal({ mode: "import", text: "" })}>↑ Import QASM</Button>
          <Button variant="outline" loading={comparing} onClick={runComparison}>
            {comparing ? "Comparing..." : "⇄ Compare Backends"}
          </Button>
          <Button variant="primary" loading={loading} onClick={runSimulation}>
            {loading ? "Running..." : "▶ Run Circuit"}
          </Button>
        </div>
      </div>
      <div className="app-gradient-line" />

      <div className="flex flex-1 overflow-hidden">
        <DndContext onDragStart={handleDragStart} onDragEnd={handleDragEnd} collisionDetection={closestCenter}>
          
          {/* Left Sidebar: Gate Palette */}
          <div className="w-64 bg-[var(--color-app-surface)] border-r border-[var(--color-app-border)] p-6 overflow-y-auto" data-lenis-prevent="true">
            <h3 className="text-xs font-bold uppercase tracking-[0.15em] text-[var(--color-app-accent)] mb-6 border-b border-[var(--color-app-border)] pb-2">
              Gate Palette
            </h3>
            <p className="text-xs text-[var(--color-app-text-muted)] mb-4">
              Drag gates onto the qubit wires.
            </p>
            <div className="grid grid-cols-3 gap-3">
              {GATES.map((gate) => (
                <DraggableGate key={gate.type} gate={gate} />
              ))}
            </div>
          </div>

          {/* Main Area: Circuit Wire Grid */}
          <div className="flex-1 p-8 overflow-y-auto bg-[var(--color-app-base)] flex flex-col" data-lenis-prevent="true">
            
            {/* Qubit & Simulation Mode Controls (Ideal vs. Noisy Testing) */}
            <div className="flex flex-wrap justify-between gap-4 mb-5 items-center">
              <div className="flex items-center gap-2 rounded-xl border border-[var(--color-app-border)] bg-[var(--color-app-surface)] p-1">
                {[
                  { id: "ideal", label: "Ideal (Noiseless)" },
                  { id: "noisy", label: "Noisy (Hardware Test)" },
                  { id: "compare", label: "Ideal vs. Noisy" },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSimMode(m.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      simMode === m.id
                        ? "bg-[var(--color-app-cta-bg)] text-[var(--color-app-cta-text)]"
                        : "text-[var(--color-app-text-muted)] hover:text-[var(--color-app-text-main)]"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-[var(--color-app-text-muted)] uppercase tracking-wider">Number of Qubits:</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={numQubits}
                  onChange={handleQubitChange}
                  className="w-16 px-2 py-1 text-xs font-mono tabular-nums rounded-lg border border-[var(--color-app-border)] bg-[var(--color-app-surface)] text-center outline-none focus:border-[var(--color-app-primary)]"
                />
              </div>
            </div>

            {/* Dedicated Noise Model Configurator (shown in Noisy / Compare modes) */}
            {simMode !== "ideal" && (
              <div className="mb-6 rounded-2xl border border-[var(--color-app-border)] bg-[var(--color-app-surface)] p-5 animate-fade-in">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <div className="text-xs font-mono font-bold uppercase tracking-wider text-[var(--color-app-primary)]">
                      Hardware Noise Model
                    </div>
                    <p className="text-xs text-[var(--color-app-text-muted)] mt-0.5">
                      {noiseParams.description || "Configure depolarizing, thermal relaxation (T1/T2), and readout error channels."}
                    </p>
                  </div>
                  <select
                    value={noisePresetId}
                    onChange={(e) => handleNoisePresetChange(e.target.value)}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--color-app-border)] bg-[var(--color-app-input-bg)] text-[var(--color-app-text-main)] outline-none focus:border-[var(--color-app-primary)] cursor-pointer"
                  >
                    {NOISE_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>{p.label}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  <div>
                    <div className="flex justify-between text-[11px] font-mono mb-1">
                      <span className="text-[var(--color-app-text-muted)]">1Q Gate Error (p1)</span>
                      <span className="tabular-nums font-semibold">{(noiseParams.p1 * 100).toFixed(2)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="0.05"
                      step="0.0005"
                      value={noiseParams.p1}
                      onChange={(e) => updateNoiseParam("p1", parseFloat(e.target.value))}
                      className="bloch-slider w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] font-mono mb-1">
                      <span className="text-[var(--color-app-text-muted)]">2Q Gate Error (p2)</span>
                      <span className="tabular-nums font-semibold">{(noiseParams.p2 * 100).toFixed(2)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="0.1"
                      step="0.001"
                      value={noiseParams.p2}
                      onChange={(e) => updateNoiseParam("p2", parseFloat(e.target.value))}
                      className="bloch-slider w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] font-mono mb-1">
                      <span className="text-[var(--color-app-text-muted)]">Readout Error</span>
                      <span className="tabular-nums font-semibold">{(noiseParams.readoutError * 100).toFixed(2)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="0.1"
                      step="0.002"
                      value={noiseParams.readoutError}
                      onChange={(e) => updateNoiseParam("readoutError", parseFloat(e.target.value))}
                      className="bloch-slider w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] font-mono mb-1">
                      <span className="text-[var(--color-app-text-muted)]">T1 Relaxation</span>
                      <span className="tabular-nums font-semibold">{noiseParams.t1Us} µs</span>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="500"
                      step="10"
                      value={Math.min(500, noiseParams.t1Us || 100)}
                      onChange={(e) => updateNoiseParam("t1Us", parseInt(e.target.value, 10))}
                      className="bloch-slider w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] font-mono mb-1">
                      <span className="text-[var(--color-app-text-muted)]">T2 Dephasing</span>
                      <span className="tabular-nums font-semibold">{noiseParams.t2Us} µs</span>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="500"
                      step="10"
                      value={Math.min(500, noiseParams.t2Us || 80)}
                      onChange={(e) => updateNoiseParam("t2Us", parseInt(e.target.value, 10))}
                      className="bloch-slider w-full"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Wires */}
            <div className="bg-[var(--color-app-card-bg)] p-6 rounded-2xl flex flex-col gap-4 border border-[var(--color-app-border)]">
              {Array.from({ length: numQubits }).map((_, i) => (
                <WireDroppable key={i} wireIndex={i} gates={circuit[i] || []} onRemove={removeGate} onUpdate={updateGate} numQubits={numQubits} />
              ))}
            </div>

            {/* Cross-Backend Comparison Results */}
            {compareResults && (
              <div className="mt-8 animate-fade-in">
                <h3 className="text-xs font-bold uppercase tracking-[0.15em] text-[var(--color-app-primary)] mb-4 border-b border-[var(--color-app-border)] pb-2">
                  Cross-Backend Comparison
                </h3>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {BACKENDS.map((b) => {
                    const r = compareResults[b.id];
                    return (
                      <div key={b.id} className="bg-[var(--color-app-card-bg)] rounded-xl p-4 border border-[var(--color-app-border)]">
                        <div className={`text-xs font-bold uppercase tracking-wider mb-3 ${b.color}`}>{b.label}</div>
                        {r?.errorText ? (
                          <div className="p-3 rounded-lg bg-[var(--color-app-error)]/10 border border-[var(--color-app-error)]/30 text-[var(--color-app-error)] font-mono text-[10px] whitespace-pre-wrap max-h-40 overflow-y-auto">
                            {r.errorText}
                          </div>
                        ) : r?.images && r.images.length > 1 ? (
                          <img
                            src={`data:image/png;base64,${r.images[1]}`}
                            className="w-full object-contain invert brightness-90 hue-rotate-180"
                            alt={`${b.label} histogram`}
                          />
                        ) : (
                          <div className="text-xs text-[var(--color-app-text-muted)] italic">No output.</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Ideal vs. Noisy Comparison Results */}
            {noiseComparison && (
              <NoiseComparisonPanel
                comparison={noiseComparison}
                simMode={simMode}
                noisePresetLabel={noiseParams.label}
              />
            )}

            {/* Simulation Results */}
            {simResult && (
              <div className="mt-8 animate-fade-in">
                <h3 className="text-xs font-bold uppercase tracking-[0.15em] text-[var(--color-app-primary)] mb-4 border-b border-[var(--color-app-border)] pb-2 flex items-center gap-2">
                  Simulation Results
                  <span className={`text-[10px] px-2 py-0.5 rounded-full border border-current ${BACKENDS.find((b) => b.id === backend)?.color}`}>
                    {BACKENDS.find((b) => b.id === backend)?.label}
                  </span>
                  <button
                    onClick={() => openTutor("Review my circuit — point out bugs and optimizations.", { code: outputPython, page: "Circuit Simulator" })}
                    className="ml-auto text-[10px] normal-case tracking-normal font-semibold px-2.5 py-1 rounded-full transition-colors"
                    style={{ border: "1px solid var(--color-app-primary)", color: "var(--color-app-primary)" }}
                  >
                    ✨ Ask AI Tutor
                  </button>
                </h3>
                
                {simResult.errorText ? (
                  <div className="p-4 rounded-lg bg-[var(--color-app-error)]/10 border border-[var(--color-app-error)]/30 text-[var(--color-app-error)] font-mono text-xs whitespace-pre-wrap">
                    {simResult.errorText}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {simResult.images && simResult.images.length > 0 && (
                      <div className="bg-[var(--color-app-card-bg)] border border-[var(--color-app-border)] rounded-xl p-4 flex justify-center">
                        <img src={`data:image/png;base64,${simResult.images[0]}`} className="max-h-64 object-contain invert brightness-90 hue-rotate-180" alt="Circuit" />
                      </div>
                    )}
                    {simResult.images && simResult.images.length > 1 && (
                      <div className="bg-[var(--color-app-card-bg)] border border-[var(--color-app-border)] rounded-xl p-4 flex justify-center">
                        <img src={`data:image/png;base64,${simResult.images[1]}`} className="max-h-64 object-contain invert brightness-90 hue-rotate-180" alt="Histogram" />
                      </div>
                    )}
                    {stateProbs && <StateProbabilityHeatmap probabilities={stateProbs} />}
                  </div>
                )}
                
                {/* Code Output */}
                {!simResult.errorText && outputPython && (
                  <div className="mt-8">
                    <div className="app-console overflow-hidden relative mt-6 mb-6">
                      <button 
                        onClick={(e) => {
                          navigator.clipboard.writeText(outputPython);
                          const btn = e.currentTarget;
                          const copyIcon = `<svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>`;
                          const checkIcon = `<svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M5 13l4 4L19 7"></path></svg>`;
                          btn.innerHTML = checkIcon;
                          btn.classList.add('!text-[#4ade80]');
                          setTimeout(() => { btn.innerHTML = copyIcon; btn.classList.remove('!text-[#4ade80]'); }, 2000);
                        }}
                        className="absolute top-3 right-3 text-[#8c8c8c] hover:text-white bg-transparent hover:bg-white/10 p-1.5 rounded flex items-center justify-center transition-all z-10"
                        title="Copy to clipboard"
                      >
                        <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>
                      </button>
                      <pre className="!m-0 !p-5 !pr-12 !bg-transparent text-[#f4f4f4] text-[0.85rem] font-mono whitespace-pre-wrap">
                        <code>{outputPython}</code>
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            )}
            
          </div>

          <DragOverlay>
            {activeDragItem ? (
              <div className={`h-12 w-12 flex items-center justify-center rounded-lg border font-mono font-bold scale-105 bg-[var(--color-app-surface)] ${activeDragItem.color}`}>
                {activeDragItem.label}
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>

      {/* OpenQASM Export/Import Modal */}
      {qasmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setQasmModal(null)}>
          <div
            className="w-full max-w-xl rounded-2xl p-6 bg-[var(--color-app-card-bg)] border border-[var(--color-app-border)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-app-text-main)" }}>
              {qasmModal.mode === "export" ? "Export to OpenQASM 2.0" : "Import from OpenQASM 2.0"}
            </h3>
            <p className="text-xs mb-4" style={{ color: "var(--color-app-text-muted)" }}>
              {qasmModal.mode === "export"
                ? "Paste this into Qiskit, PennyLane, or Cirq notebooks that support OpenQASM."
                : "Paste OpenQASM 2.0 code exported from Qiskit or another tool."}
            </p>
            <textarea
              value={qasmModal.text}
              onChange={(e) => setQasmModal({ ...qasmModal, text: e.target.value })}
              readOnly={qasmModal.mode === "export"}
              rows={10}
              className="w-full app-console p-3 font-mono tabular-nums text-xs outline-none resize-none"
              placeholder={`OPENQASM 2.0;\ninclude "qelib1.inc";\nqreg q[2];\ncreg c[2];\nh q[0];\ncx q[0],q[1];`}
            />
            {qasmError && <p className="text-xs text-[var(--color-app-error)] mt-2">{qasmError}</p>}
            <div className="flex justify-end gap-2 mt-4">
              <Button variant="outline" onClick={() => setQasmModal(null)}>Close</Button>
              {qasmModal.mode === "export" ? (
                <Button variant="primary" onClick={() => navigator.clipboard.writeText(qasmModal.text)}>Copy</Button>
              ) : (
                <Button variant="primary" onClick={() => handleImportQasm(qasmModal.text)}>Import</Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
