declare module 'qrcode.react' {
  import React from 'react';
  
  interface QRCodeProps {
    value: string;
    level?: 'L' | 'M' | 'Q' | 'H';
    loglevel?: 'L' | 'M' | 'Q' | 'H';
    includeMargin?: boolean;
    size?: number;
    bgColor?: string;
    fgColor?: string;
    style?: React.CSSProperties;
    renderAs?: 'canvas' | 'svg';
    imageSettings?: {
      src: string;
      x?: number;
      y?: number;
      height?: number;
      width?: number;
      excavate?: boolean;
    };
  }
  
  const QRCode: React.FC<QRCodeProps>;
  export default QRCode;
}
