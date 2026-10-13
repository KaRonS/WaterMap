"use client";

import { useEffect, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  Legend,
  XAxis,
  YAxis,
} from "recharts";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5080";

type Reading = { readAt: string; flowCfs: number };
type Result = { siteCode: string; readings: Reading[]; failed: boolean };

const formatTime = (ms: number) =>
  new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

export default function FlowChart({ siteCode }: { siteCode: string }) {
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_URL}/gauges/${siteCode}/readings?hours=24`, {
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<Reading[]>;
      })
      .then((readings) => setResult({ siteCode, readings, failed: false }))
      .catch((err) => {
        if (err.name !== "AbortError") {
          setResult({ siteCode, readings: [], failed: true });
        }
      });
    return () => controller.abort();
  }, [siteCode]);

  if (result?.siteCode !== siteCode) return <p>Loading...</p>;
  if (result.failed) return <p>Could not load readings. Is the API running?</p>;
  if (result.readings.length === 0) return <p>No readings in the last 24 hours.</p>;

  const data = result.readings.map((r) => ({
    time: new Date(r.readAt).getTime(),
    flow: r.flowCfs,
  }));

  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis
          dataKey="time"
          type="number"
          scale="time"
          domain={["dataMin", "dataMax"]}
          tickFormatter={formatTime}
        />
        <YAxis width={56} />
        <Tooltip
          labelFormatter={(value) => formatTime(Number(value))}
          formatter={(value) => [`${value} ft³/s`, "Flow"]}
        />
        <Legend/>
        <Line type="monotone" dataKey="flow" stroke="#1f78b4" dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
