import { ImageResponse } from 'next/og';
import { markSvg } from '../lib/brand';

// The home-screen icon: the same mark as the favicon, on a full black square (iOS rounds the corners itself).
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  const src = `data:image/svg+xml,${encodeURIComponent(markSvg({ size: 120, tile: false }))}`;
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#000' }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG by ImageResponse, not shown in a page */}
        <img src={src} width={120} height={120} alt="" />
      </div>
    ),
    size,
  );
}
