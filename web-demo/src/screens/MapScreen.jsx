import React, { useState } from "react";
import { googleMapsUrls } from "../mapUrls.js";

export default function MapScreen({ go }) {
  const [location, setLocation] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");
  const urls = googleMapsUrls(location);

  function useMyLocation() {
    setLocationError("");
    if (!navigator.geolocation) {
      setLocationError("Location is not available in this browser. Showing Mathura instead.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({ lat: position.coords.latitude, lng: position.coords.longitude });
        setLocating(false);
      },
      (error) => {
        setLocating(false);
        setLocationError(error.code === 1
          ? "Location permission was denied. The map has not changed."
          : "Couldn't get your location. The map has not changed; please try again.");
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  }

  return (
    <div className="page">
      <div className="h-row" style={{ marginTop: 6 }}>
        <div className="h2">Find care nearby</div>
        <button className="chip" onClick={useMyLocation} disabled={locating}>
          {locating ? "Locating…" : "📍 Use my location"}
        </button>
      </div>
      <p className="sub" style={{ margin: "6px 2px 10px" }}>
        Search Google Maps for gynecologists. {location ? "Showing results near your chosen location." : "Showing Mathura until you choose your location."}
      </p>
      <p className="sub" style={{ margin: "0 2px 12px", fontSize: 11.5 }}>
        The map is provided by Google. Loading it shares your IP address with Google; choosing your location sends your coordinates to Google for this search.
      </p>
      {locationError && <p className="map-error" role="status">{locationError}</p>}

      <div className="map-wrap google-map-wrap">
        <iframe
          title="Google Maps search for gynecologists"
          src={urls.embed}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      </div>
      <div className="map-actions">
        <a className="btn small" href={urls.search} target="_blank" rel="noopener noreferrer">
          Open search in Google Maps ↗
        </a>
        {location && <button className="btn small ghost" onClick={() => { setLocation(null); setLocationError(""); }}>
          Show Mathura
        </button>}
      </div>
      <p className="sub" style={{ margin: "12px 2px", fontSize: 12 }}>
        If the map doesn’t load, use the link above. Google provides the listings; confirm the clinic’s details and availability directly. For emergencies, call local emergency services.
      </p>
      <button className="btn ghost" style={{ width: "100%", marginTop: 6 }} onClick={() => go("sos")}>
        🚨 In danger? Open SOS Hub
      </button>
    </div>
  );
}
