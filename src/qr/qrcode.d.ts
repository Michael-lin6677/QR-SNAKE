declare module "qrcode" {
  interface CreatedQr {
    modules: {
      size: number;
      get(row: number, col: number): number;
    };
  }

  interface QRCodeStatic {
    create(text: string): CreatedQr;
  }

  const QRCode: QRCodeStatic;
  export default QRCode;
}
