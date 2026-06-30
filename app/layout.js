import './globals.css';

export const metadata = {
  title: 'Sentinel — AI SOC analyst',
  description: 'Autonomous, multi-step security alert investigation on the Vercel AI SDK agent loop.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
