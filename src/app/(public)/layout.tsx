import { CartDrawer } from "@/components/cart";
import {
  AnnouncementBar,
  BottomNav,
  Header,
  LocationBanner,
  LocationModal,
  PublicFooter,
  SubHeader,
} from "@/components/layout";
import { TableBanner } from "@/components/mesa";
import { LastOrderLink } from "@/components/orders/LastOrderLink";
import { SeasonalTheme } from "@/components/theme";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TableBanner />
      <AnnouncementBar />
      <Header />
      <SubHeader />
      <CartDrawer />
      <SeasonalTheme />
      <main className="flex-1 pb-[72px] md:pb-0">{children}</main>
      <PublicFooter />
      <BottomNav />
      <LastOrderLink />
      <LocationModal />
      <LocationBanner />
    </>
  );
}
