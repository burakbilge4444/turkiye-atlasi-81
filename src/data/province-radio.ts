interface Station {
  name: string;
  website: `https://${string}`;
  // Add a direct MP3/AAC stream after checking embedding permission and playback.
  stream?: `https://${string}`;
}

interface ProvinceRadio {
  stations: Station[];
  // Only set if the source ranks these entries for this province, in this exact order.
  ranking?: {
    source: `https://${string}`;
    period: string;
    metric: { tr: string; en: string };
  };
}

export const provinceRadio: Partial<Record<string, ProvinceRadio>> = {
  "23": {
    stations: [
      { name: "Radyo Fırat 89.2", website: "https://radyo.firat.edu.tr/" },
      { name: "Radyo FM 23", website: "https://www.radyofm23.com/" },
    ],
  },
};
