"use client";

import mapboxgl from "mapbox-gl";
import { useEffect, useRef } from "react";
import "mapbox-gl/dist/mapbox-gl.css";

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "";

export default function GaugeMap() {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!container.current) return;

    const map = new mapboxgl.Map({
      container: container.current,
      style: "mapbox://styles/mapbox/light-v11",
      center: [-77.5, 40.9],
      zoom: 6.5,
    });
    map.addControl(new mapboxgl.NavigationControl());

    map.on("load", () => {
      map.addSource("gauges", { type: "geojson", data: "/gauges.geojson" });
      map.addLayer({
        id: "gauges",
        type: "circle",
        source: "gauges",
        paint: {
          "circle-radius": 5,
          "circle-color": "#1f78b4",
          "circle-stroke-width": 1,
          "circle-stroke-color": "#ffffff",
        },
      });

      map.on("click", "gauges", (e) => {
        const feature = e.features?.[0] as unknown as
          | { properties: { name: string; flow_cfs: number | null } }
          | undefined;
        if (!feature) return;
        const { name, flow_cfs } = feature.properties;
        new mapboxgl.Popup()
          .setLngLat(e.lngLat)
          .setText(`${name}: ${flow_cfs ?? "n/a"} ft³/s`)
          .addTo(map);
      });
      map.on("mouseenter", "gauges", () => (map.getCanvas().style.cursor = "pointer"));
      map.on("mouseleave", "gauges", () => (map.getCanvas().style.cursor = ""));
    });

    return () => map.remove();
  }, []);

  return <div ref={container} style={{ width: "100%", height: "100vh" }} />;
}
