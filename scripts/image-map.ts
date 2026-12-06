/**
 * Product image mapping.
 *
 * Every supplied source photo is mapped to a product slug and one or more crops.
 * Crops are in source pixels and exist only to remove Instagram letterboxing,
 * "Swipe" stickers and caption overlays, never to change what the product is.
 * `alt` describes only what is visible in the photo.
 */
export type Crop = {
  /** left, top, width, height in source pixels. Omit to keep the full frame. */
  box?: [number, number, number, number];
  alt: string;
};

export type ImageMapEntry = {
  source: string;
  product: string;
  crops: Crop[];
};

export const imageMap: ImageMapEntry[] = [
  {
    source: "visionary8art-01-7d-illusion-installation.jpg",
    product: "7d-illusion-wall-art",
    crops: [{ alt: "Two framed portrait panels joined by a marble shelf that carries a teapot across both frames" }],
  },
  {
    source: "visionary8art-02-gold-ring-green-gemstone.jpg",
    product: "green-gemstone-halo-ring",
    crops: [{ alt: "Ring with an oval green stone and a halo setting, held in front of a green velvet ring box" }],
  },
  {
    source: "visionary8art-03-blood-and-bullet-rings.jpg",
    product: "blood-and-bullet-rings",
    crops: [{ box: [110, 960, 950, 925], alt: "Two silver-tone rings in a box: one with a deep red domed stone, one set in a cartridge head with a clear stone" }],
  },
  {
    source: "visionary8art-04-ammunition-keychains.jpg",
    product: "dummy-ammunition-keychains",
    crops: [
      { box: [127, 490, 916, 570], alt: "Brass-tone dummy cartridge keychains in several sizes on black velvet, one with engraved lettering" },
      { box: [127, 1225, 916, 625], alt: "Small brass-tone dummy cartridge keychain with a gold ring on black velvet" },
    ],
  },
  {
    source: "visionary8art-05-punjab-1984-wall-clock.jpg",
    product: "photo-collage-wall-clock",
    crops: [{ box: [180, 60, 820, 1020], alt: "Black wall clock with Gurmukhi numerals surrounded by twelve photo windows, below a framed Punjab collage" }],
  },
  {
    source: "visionary8art-06-12-bore-cartridge-key-holder.jpg",
    product: "12-bore-cartridge-keychain",
    crops: [{ alt: "Hands holding a clear 12 bore cartridge keychain with a gold clasp above a tray of other keychains" }],
  },
  {
    source: "visionary8art-07-farmhouse-sign-in-room.jpg",
    product: "custom-farm-sign",
    crops: [{ box: [30, 345, 2130, 2185], alt: "Green resin farm sign with a printed farm emblem, horseshoes and embedded straw, hung under a picture light" }],
  },
  {
    source: "visionary8art-08-farmhouse-sign-closeup.jpg",
    product: "custom-farm-sign",
    crops: [{ box: [0, 185, 720, 910], alt: "Close view of the green resin farm sign showing the emblem, embedded straw and a set-in steel bowl" }],
  },
  {
    source: "visionary8art-13-wooden-rope-key-holder.jpg",
    product: "running-horses-key-holder",
    crops: [{ alt: "Dark glossy branch key holder with black running horse silhouettes, hung by jute rope with keys on four hooks" }],
  },
  {
    source: "visionary8art-14-horses-wood-wall-hanging.jpg",
    product: "running-horses-key-holder",
    crops: [{ box: [110, 400, 950, 1272], alt: "Close view of the dark branch key holder with horse silhouettes and two sets of car keys" }],
  },
  {
    source: "visionary8art-09-running-horses-key-holder.jpg",
    product: "running-horses-key-holder",
    crops: [{ box: [110, 405, 950, 1267], alt: "Light flame-toned branch key holder with running horse silhouettes and an engraved cartridge keychain" }],
  },
  {
    source: "visionary8art-10-rakhi-message-gift.jpg",
    product: "rakhi-gift-box",
    crops: [{ box: [110, 195, 950, 1690], alt: "Hands unrolling a handwritten fabric scroll above printed gift boxes holding chocolates and rakhis" }],
  },
  {
    source: "visionary8art-11-car-hanging-and-key-holder.jpg",
    product: "printed-key-holder-and-car-hanging",
    crops: [{ box: [0, 640, 1170, 1420], alt: "Wooden key holders with printed panels and hooks behind two round printed car hangings on gold cord" }],
  },
  {
    source: "visionary8art-12-wall-frame-set.jpg",
    product: "heritage-wall-frame-set",
    crops: [
      { box: [38, 300, 1582, 2294], alt: "Gallery wall of twelve black ornate frames in arched, square and diamond shapes around one large portrait frame" },
      { box: [1646, 370, 514, 976], alt: "Close view of a black beaded square frame holding a Punjab collage print" },
      { box: [1646, 1541, 514, 975], alt: "Close view of a black ornate diamond frame holding an illustrated print" },
    ],
  },
  {
    source: "visionary8art-15-engraved-wood-name-sign.jpg",
    product: "live-edge-wood-sign",
    crops: [
      { box: [0, 331, 1894, 1815], alt: "Dark glossy live-edge wood sign with raised gold-tone Gurmukhi lettering" },
      { box: [280, 900, 1300, 900], alt: "Close view of the raised gold-tone lettering and glossy grain on the dark wood sign" },
    ],
  },
  {
    source: "visionary8art-16-welcome-hanger.jpg",
    product: "horseshoe-welcome-sign",
    crops: [{ box: [0, 90, 640, 955], alt: "Black horseshoe lettering spelling Welcome with a hanging name board, below a branch key holder" }],
  },
  {
    source: "visionary8art-17-round-wall-sign.jpg",
    product: "clutch-plate-wall-clock",
    crops: [{ alt: "Round wall clock built on a clutch plate with green springs, hex nuts and Gurmukhi numerals, held up in a lounge" }],
  },
  {
    source: "visionary8art-18-cartridge-keychains.jpg",
    product: "engraved-wooden-cartridge-keychain",
    crops: [{ box: [0, 248, 640, 640], alt: "Two wooden cartridge-shaped keychains with brass bases and engraved surnames, resting on driftwood beside a car key" }],
  },
  {
    source: "visionary8art-19-black-name-plaque.jpg",
    product: "punjab-map-wall-clock-and-plaques",
    crops: [{ alt: "Matte black ring clock with a Punjab map centre and gold Gurmukhi numerals, with three oval black plaques in front" }],
  },
  {
    source: "visionary8art-20-7d-photo-frame.jpg",
    product: "7d-photo-memory-frame",
    crops: [{ box: [170, 430, 1120, 790], alt: "Wall frame with raised name lettering, printed photos, fabric curtains, paper butterflies and a soft toy" }],
  },
];
