// Model-specific product photography from the linked product pages.
const photos = {
  "sure-vent": {
    "manufacturer": "Oatey",
    "part_number": "39239",
    "source": "https://www.lowes.com/pd/Oatey-Oatey-Sure-Vent-1-5-in-20-Branch-8-Stack-DFU-Air-Admittance-Valve-Installation-Kit/5015754713"
  },
  "fill-valve": {
    "manufacturer": "Fluidmaster",
    "part_number": "400A-036-T15",
    "source": "https://www.homedepot.com/p/Fluidmaster-400A-Universal-Toilet-Fill-Valve-with-Brass-Shank-400A-036-T15/313615766"
  },
  "expansion-tank": {
    "manufacturer": "Everbilt",
    "part_number": "HDET2G",
    "source": "https://www.homedepot.com/p/Everbilt-2-gal-Carbon-Steel-Thermal-Water-Heater-Expansion-Tank-HDET2G/330866982"
  },
  "sharkbite-half": {
    "manufacturer": "SharkBite",
    "part_number": "UR008A",
    "source": "https://www.homedepot.com/p/323667924"
  },
  "brasscraft-stop": {
    "manufacturer": "BrassCraft",
    "part_number": "G2CR19X C1",
    "source": "https://www.homedepot.com/p/202047059"
  },
  "elkay-strainer": {
    "manufacturer": "Elkay",
    "part_number": "LK35",
    "source": "https://www.homedepot.com/p/202266928"
  },
  "charlotte-tee": {
    "manufacturer": "Charlotte Pipe",
    "part_number": "PVC 00400 0800",
    "source": "https://www.homedepot.com/p/203393640"
  },
  "moen-1222": {
    "manufacturer": "Moen",
    "part_number": "1222",
    "source": "https://www.homedepot.com/p/202059049"
  },
  "delta-cartridge": {
    "manufacturer": "Delta",
    "part_number": "RP46074",
    "source": "https://www.deltafaucet.com/parts/product/RP46074.html"
  },
  "kohler-canister": {
    "manufacturer": "Kohler",
    "part_number": "GP1059291",
    "source": "https://www.homedepot.com/p/202524230"
  },
  "fluidmaster-flapper": {
    "manufacturer": "Fluidmaster",
    "part_number": "501P21",
    "source": "https://www.homedepot.com/p/100584018"
  }
};

export function photoFor(part) {
  const photo = photos[part.slug];
  if (!photo || photo.manufacturer !== part.manufacturer || photo.part_number !== part.part_number) return null;
  return {url: './parts/' + part.slug + '.webp', source: photo.source};
}
