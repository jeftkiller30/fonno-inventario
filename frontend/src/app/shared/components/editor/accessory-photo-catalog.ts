interface AccessoryPhotoInput {
  brand: string;
  category: string;
  name: string;
  model: string;
  color: string;
}

interface CatalogPhoto {
  brand: "samsung" | "apple" | "jbl";
  category: "charger" | "cable" | "audio" | "case" | "speaker";
  skus: readonly string[];
  names?: readonly string[];
  colors: readonly string[];
  image: string;
}

const tune520bt = [
  ["Negro", "Black", "JBLT520BTBLK", "https://mm.jbl.com/dw/image/v2/AAUJ_PRD/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwb980b623/01.JBL_Tune_520BT_ProductImage_Hero_Black.png?sfrm=png&sw=537"],
  ["Azul", "Blue", "JBLT520BTBLU", "https://www.jbl.es/dw/image/v2/BFND_PRD/on/demandware.static/-/Sites-masterCatalog_Harman/default/dw243e33a8/01.JBL_Tune_520BT_ProductImage_Hero_Blue.png?sh=70&sw=70"],
  ["Morado", "Purple", "JBLT520BTPUR", "https://www.jbl.es/dw/image/v2/BFND_PRD/on/demandware.static/-/Sites-masterCatalog_Harman/default/dw3a89ddb1/01.JBL_Tune_520BT_ProductImage_Hero_Purple.png?sh=70&sw=70"],
  ["Blanco", "White", "JBLT520BTWHT", "https://www.jbl.es/dw/image/v2/BFND_PRD/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwfecd0c7f/01.JBL_Tune_520BT_ProductImage_Hero_White.png?sh=70&sw=70"],
] as const;

const catalog: readonly CatalogPhoto[] = [
  {
    brand: "samsung",
    category: "charger",
    skus: ["EP-T2510XBTGTW"],
    names: ["Cargador Samsung 25W", "Adaptador Samsung 25W", "EP-T2510"],
    colors: ["Negro", "Black"],
    // Samsung Latinoamérica, kit negro con cable y enchufe tipo A.
    // https://shop.samsung.com/latin/cac/sv/25w-power-adapter-ep-t2510xbtgtw.html
    image: "/assets/products/accessories/samsung-ep-t2510xbtgtw-black.png",
  },
  {
    brand: "samsung",
    category: "charger",
    skus: ["EP-T2510XWEGWW"],
    names: ["Cargador Samsung 25W", "Adaptador Samsung 25W", "EP-T2510"],
    colors: ["Blanco", "Blanca", "White"],
    // Samsung Perú, kit blanco con cable, SKU EP-T2510XWEGWW.
    // https://www.samsung.com/pe/mobile-accessories/25w-power-adapter-white-ep-t2510xwegww/
    image: "https://images.samsung.com/is/image/samsung/p6pim/pe/ep-t2510xwegww/gallery/pe-25w-power-adapter-ep-t2510-516368-ep-t2510xwegww-thumb-546020750?%24104_104_PNG%24=",
  },
  {
    brand: "samsung",
    category: "audio",
    skus: ["SM-R400NZAAEUA"],
    names: ["Samsung Galaxy Buds FE", "Galaxy Buds FE", "Buds FE", "SM-R400"],
    colors: ["Grafito", "Graphite"],
    // Samsung UK, Galaxy Buds FE grafito.
    // https://www.samsung.com/uk/audio-sound/galaxy-buds/galaxy-buds-fe-graphite-sm-r400nzaaeua/
    image: "https://images.samsung.com/is/image/samsung/p6pim/uk/sm-r400nzaaeua/gallery/uk-galaxy-buds-fe-sm-r400nzaaeua-thumb-538543282?%24104_104_PNG%24=",
  },
  {
    brand: "apple",
    category: "charger",
    skus: ["MWVV3AM/A"],
    names: ["Cargador Apple USB-C 20 W", "MWVV3", "20W USB-C Power Adapter", "Adaptador de corriente USB-C de 20 W", "Cargador USB-C de 20 W", "Cargador USB-C 20 W"],
    colors: ["Blanco", "Blanca", "White"],
    // Apple, modelo MWVV3AM/A con enchufe tipo A.
    // https://www.apple.com/shop/product/mwvv3am/a/20w-usb-c-power-adapter
    image: "https://store.storeimages.cdn-apple.com/1/as-images.apple.com/is/MWVV3?.v=Z0NhK081OTZRcVdjS2kxLys5ZGpDUWtuVHYzMERCZURia3c5SzJFOTlPaUxZRW05UENvR2I1ditwQTlTUkJwZHVBYVpQODZ2VDA1a1lBSm83UHYrTWc&fmt=jpeg&hei=1144&qlt=90&wid=1144",
  },
  {
    brand: "apple",
    category: "cable",
    skus: ["MW493AM/A"],
    names: ["Cable Apple USB-C 60 W 1 m", "MW493", "60W USB-C Charge Cable (1 m)", "Cable de carga USB-C de 60 W (1 m)", "Cable USB-C 60 W 1 m"],
    colors: ["Blanco", "Blanca", "White"],
    // Apple, cable USB-C de 60 W (1 m).
    // https://www.apple.com/shop/product/mw493am/a/60w-usb-c-charge-cable-1-m
    image: "https://store.storeimages.cdn-apple.com/1/as-images.apple.com/is/MQKJ3?.v=UmJ0VnhkMm9DbDhxclVzaXlNbnVRUWtuVHYzMERCZURia3c5SzJFOTlPaWk0MUtKM1cwZkI0WFZOa2NIRHpiRHJSd3NRNlBrUkNpQkIyQjhrbHZqb2c&fmt=jpeg&hei=1144&qlt=90&wid=1144",
  },
  {
    brand: "apple",
    category: "audio",
    skus: ["MYQY3AM/A"],
    names: ["Apple EarPods USB-C", "EarPods (USB-C)", "MYQY3"],
    colors: ["Blanco", "Blanca", "White"],
    // Apple, EarPods con conector USB-C.
    // https://www.apple.com/shop/product/myqy3am/a/earpods-usb-c
    image: "https://store.storeimages.cdn-apple.com/1/as-images.apple.com/is/MTJY3?.v=Y1B2Rk5LMWY4dldFczFQRktGMnBzQWtuVHYzMERCZURia3c5SzJFOTlPZ3g4bUUvaUhjM1pNYS9QZDhuRlp2SWxsWkpjY2g2U1oxTURTR2JLZHQrenc&fmt=jpeg&hei=1144&qlt=90&wid=1144",
  },
  {
    brand: "apple",
    category: "case",
    skus: ["MGFT4ZM/A", "MGFT4LL/A"],
    names: ["Funda transparente con MagSafe para iPhone 17 Pro", "iPhone 17 Pro Clear Case with MagSafe"],
    colors: ["Transparente", "Clear"],
    // Apple, funda transparente mostrada colocada sobre un iPhone 17 Pro.
    // https://www.apple.com/ca/shop/product/mgft4zm/a/iphone-17-pro-clear-case-with-magsafe
    image: "https://store.storeimages.cdn-apple.com/1/as-images.apple.com/is/MGFT4?.v=T3Z0eitESTAyalNkUGhyODZrNVord2tuVHYzMERCZURia3c5SzJFOTlPaWVqbEpIZ1hib0hHcnQwY0VMaEZFTnFJRThxYjdVL25uRTlzQnljSUdRL2c&fmt=jpeg&hei=1144&qlt=90&wid=1144",
  },
  // https://www.jbl.es/TUNE520BT.html
  ...tune520bt.map(([color, alias, sku, image]): CatalogPhoto => ({
    brand: "jbl",
    category: "audio",
    skus: [sku, sku + "AM"],
    names: ["Audífonos JBL Tune 520BT", "JBL Tune 520BT", "Tune 520BT", "Auriculares JBL Tune 520BT"],
    colors: [color, alias],
    image,
  })),
  {
    brand: "jbl",
    category: "speaker",
    skus: ["JBLGO4BLK", "JBLGO4BLKAM"],
    names: ["Parlante JBL Go 4", "JBL Go 4", "Altavoz JBL Go 4"],
    colors: ["Negro", "Black"],
    // https://www.jbl.com/JBLGO4BLKAM.html
    image: "https://www.jbl.com.co/dw/image/v2/BFND_PRD/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwd5681c40/JBL_GO_4_3_4_LEFT_BLACK_48178_x1.png?sh=1605&sw=1605",
  },
];

const categories = new Map<CatalogPhoto["category"], readonly string[]>([
  ["charger", ["cargadores", "cargador", "adaptadores de corriente"]],
  ["cable", ["cables", "cable", "cables usb", "accesorios"]],
  ["audio", ["audifonos", "audifono", "auriculares", "auricular", "audio"]],
  ["case", ["protectores", "protector", "fundas", "funda", "estuches"]],
  ["speaker", ["parlantes", "altavoces", "audio", "accesorios"]],
]);

export const accessoryCatalog = catalog.map((entry) => ({
  name: entry.names?.[0] ?? entry.skus[0],
  brand: entry.brand,
  categories: categories.get(entry.category) ?? [],
  color: entry.colors[0],
  image: entry.image,
  aliases: [...entry.skus, ...(entry.names ?? []), ...entry.colors],
}));

function normalized(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase().replace(/\s+/g, " ");
}

function modelKey(text: string, brand: string): string {
  const value = normalized(text);
  const withoutBrand = value.startsWith(brand + " ") ? value.slice(brand.length + 1) : value;
  return withoutBrand.replace(/[^a-z0-9.+]/g, "");
}

export function catalogAccessoryPhoto({ brand: rawBrand, category: rawCategory, name, model, color: rawColor }: AccessoryPhotoInput): string {
  const brand = normalized(rawBrand);
  const category = normalized(rawCategory);
  const color = normalized(rawColor);
  const product = modelKey(model.trim() || name, brand);
  if (!product) return "";

  return catalog.find((entry) => {
    if (entry.brand !== brand || !categories.get(entry.category)?.includes(category)) return false;
    const exactSku = entry.skus.some((sku) => modelKey(sku, brand) === product);
    if (!color) return exactSku;
    return (exactSku || entry.names?.some((alias) => modelKey(alias, brand) === product)) &&
      entry.colors.some((alias) => normalized(alias) === color);
  })?.image ?? "";
}
