import * as THREE from 'three';

export function createLicensePlateTexture(
  text = 'M UG 0104',
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;

  // White reflective plate background
  ctx.fillStyle = '#F2F4F7';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle dark border
  ctx.strokeStyle = '#1E2229';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, canvas.width - 6, canvas.height - 6);

  // EU blue left band
  ctx.fillStyle = '#0D47A1';
  ctx.fillRect(6, 6, 54, canvas.height - 12);

  // EU circle of stars (simplified dots)
  ctx.fillStyle = '#FACC15';
  const cx = 33;
  const cy = 36;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Country code D
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('D', 33, 82);

  // Registration characters
  ctx.fillStyle = '#141619';
  ctx.font = '800 58px Montserrat, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 286, 59);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 512, 512);

  // Soft outer oval shadow
  const outer = ctx.createRadialGradient(256, 256, 30, 256, 256, 245);
  outer.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
  outer.addColorStop(0.48, 'rgba(0, 0, 0, 0.34)');
  outer.addColorStop(0.78, 'rgba(0, 0, 0, 0.11)');
  outer.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = outer;
  ctx.fillRect(0, 0, 512, 512);

  // Darker tire footprint grounding zones
  const drawTireSpot = (x: number, y: number) => {
    const g = ctx.createRadialGradient(x, y, 4, x, y, 44);
    g.addColorStop(0, 'rgba(0,0,0,0.62)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 44, y - 44, 88, 88);
  };
  drawTireSpot(165, 130);
  drawTireSpot(347, 130);
  drawTireSpot(165, 382);
  drawTireSpot(347, 382);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createFloorSketchTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 1024, 1024);

  // Subtle architectural studio lines matching Slide 02 ground accent
  ctx.strokeStyle = 'rgba(40, 40, 45, 0.22)';
  ctx.lineWidth = 2;

  // Front aerodynamic reference lines
  ctx.beginPath();
  ctx.moveTo(220, 740);
  ctx.lineTo(804, 740);
  ctx.moveTo(290, 765);
  ctx.lineTo(734, 765);
  ctx.stroke();

  // Subtle center crosshairs
  ctx.strokeStyle = 'rgba(40, 40, 45, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(512, 160);
  ctx.lineTo(512, 864);
  ctx.moveTo(180, 512);
  ctx.lineTo(844, 512);
  ctx.stroke();

  // Signature subtle script lines under front bumper (as seen in frame 00:05)
  ctx.fillStyle = 'rgba(30, 30, 34, 0.35)';
  ctx.font = 'italic 600 18px Montserrat, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('911 Carrera 4S · Weissach Studio', 512, 795);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createBrakeRotorTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const cx = 128;
  const cy = 128;

  ctx.fillStyle = '#9AA0A8';
  ctx.fillRect(0, 0, 256, 256);

  // Concentric brushed machining rings
  for (let r = 42; r < 124; r += 3) {
    ctx.strokeStyle = r % 6 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(40,44,50,0.25)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Cross-drilled ventilation holes in curved pattern
  ctx.fillStyle = '#2A2D32';
  for (let spoke = 0; spoke < 16; spoke++) {
    const baseAngle = (spoke / 16) * Math.PI * 2;
    for (let h = 0; h < 4; h++) {
      const r = 58 + h * 15;
      const a = baseAngle + h * 0.08;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createCenterCapTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#B8BDC4';
  ctx.fillRect(0, 0, 128, 128);

  // Outer machined ring
  ctx.strokeStyle = '#555A62';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(64, 64, 56, 0, Math.PI * 2);
  ctx.stroke();

  // Miniature Porsche shield motif
  ctx.fillStyle = '#D3B152';
  ctx.beginPath();
  ctx.moveTo(46, 34);
  ctx.lineTo(82, 34);
  ctx.lineTo(82, 70);
  ctx.quadraticCurveTo(82, 92, 64, 100);
  ctx.quadraticCurveTo(46, 92, 46, 70);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2B210B';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Red & black accent quadrants
  ctx.fillStyle = '#9E1A1E';
  ctx.fillRect(64, 42, 16, 14);
  ctx.fillRect(48, 58, 16, 14);
  ctx.fillStyle = '#181818';
  ctx.fillRect(64, 49, 16, 5);
  ctx.fillRect(48, 65, 16, 5);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}
