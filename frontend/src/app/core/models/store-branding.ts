export function storeBranding(name: string = "") {
  if (/fonno express|tienda norte/i.test(name))
    return {
      name: "FONNO Express",
      logo: "assets/stores/fonno-express.jpeg",
    };
  if (/\bhio\b|tienda sur/i.test(name))
    return { name: "HIO", logo: "assets/stores/hio.jpeg" };
  if (/fonno importaciones|tienda centro/i.test(name))
    return {
      name: "FONNO Importaciones",
      logo: "assets/stores/fonno-importaciones.jpeg",
    };
  return { name, logo: "" };
}
