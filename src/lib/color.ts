export function hexToRgb(hex: string): [number, number, number] {
  const [red = '00', green = '00', blue = '00'] = hex.match(/[0-9a-f]{2}/gi) ?? [];
  return [parseInt(red, 16), parseInt(green, 16), parseInt(blue, 16)];
}

export function rgbToHex(rgb: [number, number, number]) {
  return '#' + rgb.map((channel) => channel.toString(16).padStart(2, '0')).join('');
}

export interface HsvColor {
  hue: number;
  saturation: number;
  brightness: number;
}

export function hexToHsv(hex: string): HsvColor {
  const [red, green, blue] = hexToRgb(hex).map((channel) => channel / 255);
  const maximum = Math.max(red, green, blue);
  const difference = maximum - Math.min(red, green, blue);
  let hue = 0;
  if (difference !== 0) {
    if (maximum === red) hue = (green - blue) / difference;
    else if (maximum === green) hue = (blue - red) / difference + 2;
    else hue = (red - green) / difference + 4;
  }
  return { hue: (hue * 60 + 360) % 360, saturation: maximum ? difference / maximum * 100 : 0, brightness: maximum * 100 };
}

export function hsvToHex({ hue, saturation, brightness }: HsvColor) {
  const value = brightness / 100;
  const chroma = value * saturation / 100;
  const channel = (index: number) => {
    const sector = (index + hue / 60) % 6;
    const component = value - chroma * Math.max(0, Math.min(sector, 4 - sector, 1));
    return Math.round(255 * component).toString(16).padStart(2, '0');
  };
  return '#' + channel(5) + channel(3) + channel(1);
}
