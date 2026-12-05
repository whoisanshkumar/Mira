import test from "node:test";
import assert from "node:assert/strict";
import { googleMapsUrls } from "../src/mapUrls.js";

test("default map searches Mathura without device coordinates", () => {
  const { embed, search } = googleMapsUrls(null);
  const e = new URL(embed), s = new URL(search);
  assert.equal(e.hostname, "maps.google.com");
  assert.equal(e.searchParams.get("output"), "embed");
  assert.equal(e.searchParams.get("q"), "gynecologist near Mathura, Uttar Pradesh, India");
  assert.equal(s.hostname, "www.google.com");
  assert.equal(s.searchParams.get("api"), "1");
  assert.equal(s.searchParams.get("query"), e.searchParams.get("q"));
});

test("selected location is used in both Google searches", () => {
  const { embed, search } = googleMapsUrls({ lat: 28.5, lng: 77.2 });
  assert.equal(new URL(embed).searchParams.get("q"), "gynecologist near 28.5,77.2");
  assert.equal(new URL(search).searchParams.get("query"), "gynecologist near 28.5,77.2");
});
