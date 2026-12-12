import { OptimizedPicture } from "@/components/ui/OptimizedPicture";

export function AppDownloadBanner() {
  return (
    <div className="relative -mx-4 mt-12 overflow-hidden md:-mx-margin-desktop">
      <div className="aspect-square md:aspect-[4.56]">
        <OptimizedPicture
          src="/banner-descargaapp_desktop.webp"
          mobileSrc="/banner-descargaapp_mobile.png"
          alt="Descarga la app Corrales"
          width={1600}
          height={351}
          mobileWidth={640}
          mobileHeight={640}
          pictureClassName="block h-full"
          className="block h-full w-full object-cover"
        />
      </div>
    </div>
  );
}
