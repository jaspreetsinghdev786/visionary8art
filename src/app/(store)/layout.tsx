import { Footer } from "@/components/store/footer";
import { Header } from "@/components/store/header";
import { NavLoader } from "@/components/store/nav-loader";
import { WhatsAppButton } from "@/components/store/footer";

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
      <WhatsAppButton />
      <NavLoader />
    </>
  );
}
