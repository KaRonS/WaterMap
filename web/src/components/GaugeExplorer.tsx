"use client";

import { useState } from "react";
import FlowChart from "./FlowChart";
import GaugeMap, { type SelectedGauge } from "./GaugeMap";

export default function GaugeExplorer() {
  const [selected, setSelected] = useState<SelectedGauge | null>(null);

  return (
    <div style={{ display: "flex", height: "100vh" }}>
      <div style={{ flex: 1 }}>
        <GaugeMap onSelect={setSelected} />
      </div>
      <aside
        style={{
          width: 380,
          padding: 16,
          overflowY: "auto",
          borderLeft: "1px solid #ddd",
        }}
      >
        {selected ? (
          <>
            <h2 style={{ fontSize: 18, marginBottom: 4 }}>{selected.name}</h2>
            <p style={{ marginBottom: 16 }}>Streamflow, last 24 hours (ft³/s)</p>
            <FlowChart siteCode={selected.siteCode} />
          </>
        ) : (
          <p>Click a gauge on the map to see its recent flow.</p>
        )}
      </aside>
    </div>
  );
}
