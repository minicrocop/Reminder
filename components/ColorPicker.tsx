import { useMemo, useState } from 'react';
import { StyleSheet, View, type PointerEvent } from 'react-native';

import { theme } from '@/constants/theme';
import { hexToHsv, hsvToHex, hueColor } from '@/lib/color';

const PANEL_HEIGHT = 160;
const HUE_HEIGHT = 28;

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

export function ColorPicker({ color, onChange }: { color: string; onChange: (color: string) => void }) {
  const initial = useMemo(() => hexToHsv(color), [color]);
  const [hue, setHue] = useState(initial.hue);
  const [saturation, setSaturation] = useState(initial.saturation);
  const [value, setValue] = useState(initial.value);
  const [panel, setPanel] = useState({ width: 1, height: PANEL_HEIGHT });
  const [hueWidth, setHueWidth] = useState(1);

  function emit(nextHue: number, nextSaturation: number, nextValue: number) {
    setHue(nextHue);
    setSaturation(nextSaturation);
    setValue(nextValue);
    onChange(hsvToHex(nextHue, nextSaturation, nextValue));
  }

  function onPanel(event: PointerEvent) {
    const x = clamp01(event.nativeEvent.offsetX / panel.width);
    const y = clamp01(event.nativeEvent.offsetY / panel.height);
    emit(hue, x, 1 - y);
  }

  function onHue(event: PointerEvent) {
    const nextHue = clamp01(event.nativeEvent.offsetX / hueWidth) * 360;
    emit(nextHue, saturation, value);
  }

  return (
    <View style={styles.wrap}>
      <View
        onLayout={(event) => setPanel(event.nativeEvent.layout)}
        onPointerDown={onPanel}
        onPointerMove={(event) => {
          if (event.nativeEvent.buttons === 0) return;
          onPanel(event);
        }}
        style={[styles.panel, { backgroundColor: hueColor(hue) }]}>
        <View style={styles.sat} />
        <View style={styles.val} />
        <View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              left: saturation * panel.width - 8,
              top: (1 - value) * panel.height - 8,
            },
          ]}
        />
      </View>
      <View
        onLayout={(event) => setHueWidth(event.nativeEvent.layout.width)}
        onPointerDown={onHue}
        onPointerMove={(event) => {
          if (event.nativeEvent.buttons === 0) return;
          onHue(event);
        }}
        style={styles.hue}>
        <View
          pointerEvents="none"
          style={[styles.hueThumb, { left: (hue / 360) * hueWidth - 8 }]}
        />
      </View>
      <View style={[styles.preview, { backgroundColor: hsvToHex(hue, saturation, value) }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 12,
  },
  panel: {
    height: PANEL_HEIGHT,
    borderRadius: 16,
    overflow: 'hidden',
  },
  sat: {
    ...StyleSheet.absoluteFill,
    backgroundImage: 'linear-gradient(to right, #FFFFFF, transparent)',
  },
  val: {
    ...StyleSheet.absoluteFill,
    backgroundImage: 'linear-gradient(to top, #000000, transparent)',
  },
  thumb: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  hue: {
    height: HUE_HEIGHT,
    borderRadius: 14,
    overflow: 'hidden',
    justifyContent: 'center',
    backgroundImage:
      'linear-gradient(to right, #FF0000, #FFFF00, #00FF00, #00FFFF, #0000FF, #FF00FF, #FF0000)',
  },
  hueThumb: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: theme.card,
  },
  preview: {
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.line,
  },
});
