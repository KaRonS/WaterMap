"use client";

import mapboxgl from "mapbox-gl";
import { useEffect, useRef } from "react";
import "mapbox-gl/dist/mapbox-gl.css";

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "";

export type SelectedGauge = { siteCode: string; name: string };

type Props = { onSelect: (gauge: SelectedGauge) => void };

export default function GaugeMap({ onSelect }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const onSelectRef = useRef(onSelect);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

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
          | { properties: { site_code: string; name: string } }
          | undefined;
        if (!feature) {
          return;
        }
        onSelectRef.current({
          siteCode: feature.properties.site_code,
          name: feature.properties.name,
        });
      });
      map.on("mouseenter", "gauges", () => (map.getCanvas().style.cursor = "pointer"));
      map.on("mouseleave", "gauges", () => (map.getCanvas().style.cursor = ""));
    });

    return () => map.remove();
  }, []);

  return <div ref={container} style={{ width: "100%", height: "100vh" }} />;
}
