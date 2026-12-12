"use client";

import { useEffect, useId, useRef, useState } from "react";

import { GOOGLE_MAPS_KEY, importGeocoding, importPlaces } from "@/lib/google-maps";

interface PlacesAutocompleteProps {
  value?: string;
  onChange: (value: string) => void;
  onCoordinates?: (lat: number, lng: number) => void;
  placeholder?: string;
  disabled?: boolean;
}

interface Suggestion {
  id: string;
  text: string;
  prediction: google.maps.places.PlacePrediction;
}

// Sesgo hacia Cusco: sin él, «Av. El Sol 500» puede salir primero en Lima o Arequipa.
// Centro de Cusco: sesga y ordena los resultados por cercanía. (Un LatLngBounds o Circle da error en la API JS.)
const CUSCO_CENTER = { lat: -13.53195, lng: -71.96746 };
const MIN_CHARS = 3;
const DEBOUNCE_MS = 250;

const INPUT_CLASS =
  "w-full bg-surface-container-high border-none rounded-xl py-4 pl-12 pr-4 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all placeholder:text-outline text-on-surface";

const PIN_ICON = (
  <span
    className="material-symbols-outlined pointer-events-none absolute top-1/2 left-4 z-10 -translate-y-1/2 text-outline"
    style={{ fontVariationSettings: "'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24" }}
    aria-hidden="true"
  >
    location_on
  </span>
);

export function PlacesAutocomplete({
  value = "",
  onChange,
  onCoordinates,
  placeholder = "Calle, número y urbanización",
  disabled = false,
}: PlacesAutocompleteProps) {
  const listId = useId();
  // `draft` es lo que el usuario está escribiendo; null = mostrar el valor del padre.
  const [draft, setDraft] = useState<string | null>(null);
  const [prevValue, setPrevValue] = useState(value);
  if (prevValue !== value) {
    // El valor cambió desde fuera (p. ej. «usar mi ubicación»): descartar lo escrito.
    setPrevValue(value);
    setDraft(null);
  }
  const text = draft ?? value;
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const sessionRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const requestRef = useRef(0);
  const onChangeRef = useRef(onChange);
  const onCoordsRef = useRef(onCoordinates);

  useEffect(() => {
    onChangeRef.current = onChange;
    onCoordsRef.current = onCoordinates;
  });

  // Búsqueda con debounce. Cada petición lleva un número para descartar respuestas viejas.
  useEffect(() => {
    if (!GOOGLE_MAPS_KEY || draft === null || draft.trim().length < MIN_CHARS) return;
    const id = ++requestRef.current;
    const timer = setTimeout(async () => {
      try {
        const places = await importPlaces();
        sessionRef.current ??= new places.AutocompleteSessionToken();
        const { suggestions: raw } =
          await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input: text,
            language: "es",
            includedRegionCodes: ["pe"],
            locationBias: CUSCO_CENTER,
            origin: CUSCO_CENTER,
            sessionToken: sessionRef.current,
          });
        if (id !== requestRef.current) return;
        const next = raw
          .filter((s) => s.placePrediction)
          .slice(0, 5)
          .map((s) => ({
            id: s.placePrediction!.placeId,
            text: s.placePrediction!.text.text,
            prediction: s.placePrediction!,
          }));
        setSuggestions(next);
        setActive(-1);
        setOpen(next.length > 0);
      } catch (err) {
        console.error("[PlacesAutocomplete]", err);
      }
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text, draft]);

  async function select(s: Suggestion) {
    setDraft(null);
    setOpen(false);
    setSuggestions([]);
    onChangeRef.current(s.text);
    try {
      const place = s.prediction.toPlace();
      await place.fetchFields({ fields: ["location"] });
      if (place.location) onCoordsRef.current?.(place.location.lat(), place.location.lng());
    } catch (err) {
      console.error("[PlacesAutocomplete]", err);
    } finally {
      sessionRef.current = null; // la sesión de facturación termina al elegir
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || suggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      void select(suggestions[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  // Sin clave: campo de texto simple, para que el pedido siga funcionando.
  const visible = draft !== null && draft.trim().length >= MIN_CHARS ? suggestions : [];

  if (!GOOGLE_MAPS_KEY) {
    return (
      <div className="relative">
        {PIN_ICON}
        <input
          type="text"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className={INPUT_CLASS}
        />
      </div>
    );
  }

  return (
    <div className="relative">
      {PIN_ICON}
      <input
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        placeholder={placeholder}
        value={text}
        disabled={disabled}
        onChange={(e) => {
          setDraft(e.target.value);
          if (e.target.value === "") onChange("");
        }}
        onFocus={() => visible.length > 0 && setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={handleKeyDown}
        className={INPUT_CLASS}
      />
      {open && visible.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="border-outline-variant bg-surface absolute top-full right-0 left-0 z-20 mt-1 overflow-hidden rounded-lg border shadow-lg"
        >
          {visible.map((s, i) => (
            <li
              key={s.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              // mouseDown (no click) para que el blur del input no cierre la lista antes de elegir.
              onMouseDown={(e) => {
                e.preventDefault();
                void select(s);
              }}
              onMouseEnter={() => setActive(i)}
              className={`border-surface-container-high cursor-pointer border-b px-4 py-3 text-sm last:border-b-0 ${
                i === active ? "bg-surface-container-high" : ""
              }`}
            >
              {s.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function component(
  components: google.maps.GeocoderAddressComponent[],
  ...types: string[]
): string | undefined {
  for (const type of types) {
    const found = components.find((c) => c.types.includes(type));
    if (found) return found.long_name;
  }
  return undefined;
}

/** Coordenadas → dirección corta («Av. El Sol 500, Wanchaq»). Devuelve null si no hay clave o falla. */
export async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  if (!GOOGLE_MAPS_KEY) return null;
  try {
    const { Geocoder } = await importGeocoding();
    const { results } = await new Geocoder().geocode({ location: { lat, lng }, language: "es" });
    const usable = results.filter((r) => !r.types.includes("plus_code"));
    const best =
      usable.find((r) => r.types.includes("street_address") || r.types.includes("premise")) ??
      usable.find((r) => r.types.includes("route")) ??
      usable[0];
    if (!best) return null;

    const route = component(best.address_components, "route");
    if (!route) return best.formatted_address;
    const number = component(best.address_components, "street_number");
    const area = component(
      best.address_components,
      "neighborhood",
      "sublocality_level_1",
      "sublocality",
      "locality",
    );
    const street = number ? `${route} ${number}` : route;
    return area ? `${street}, ${area}` : street;
  } catch (err) {
    console.error("[reverseGeocode]", err);
    return null;
  }
}
