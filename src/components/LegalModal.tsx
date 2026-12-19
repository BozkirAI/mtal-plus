import { useEffect, useRef } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";

interface LegalModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function LegalModal({ isOpen, onClose }: LegalModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (isOpen && !el.open) {
      el.showModal();
    } else if (!isOpen && el.open) {
      el.close();
    }
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      className="bz-dialog"
      aria-labelledby="legal-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        const el = dialogRef.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const outside =
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom;
        if (outside) onClose();
      }}
    >
      <VStack gap={3} padding={5} style={{ maxHeight: "80dvh", overflowY: "auto" }}>
        <HStack hAlign="between" vAlign="center" gap={2}>
          <Heading level={1} id="legal-dialog-title" style={{ fontSize: "1.2rem" }}>
            Yasal Uyarı, KVKK ve İletişim
          </Heading>
          <Button label="Kapat" size="sm" variant="ghost" onClick={onClose} />
        </HStack>

        <Divider />

        <VStack gap={1.5}>
          <Heading level={2} style={{ fontSize: "1rem" }}>
            1. Resmî Bağımsızlık ve 5846 Sayılı FSEK Telif Şeffaflığı
          </Heading>
          <Text type="supporting" color="secondary" as="p" style={{ margin: 0, lineHeight: 1.65 }}>
            BozkırEdu MTAL+, T.C. Millî Eğitim Bakanlığı (MEB) veya herhangi bir resmi kurum ile
            bağlantılı değildir; 5580 sayılı Kanun kapsamında özel öğretim kurumu değildir. Telifli
            MEB ders kitaplarının kopyasını değil, 2026 mesleki eğitim öğretim programlarıyla uyumlu
            özgün çalışma özetleri ve alıştırmalar sunar. Ücretsiz, reklamsız ve MIT lisanslıdır
            (kaynak kodu MIT lisansı altındadır; özgün ders özetleri 5846 sayılı FSEK kapsamında
            bağımsız eğitim materyali olarak sunulur).
          </Text>
        </VStack>

        <Divider />

        <VStack gap={1.5}>
          <Heading level={2} style={{ fontSize: "1rem" }}>
            2. Gizlilik ve KVKK (6698 Sayılı Kanun) Bilgilendirmesi
          </Heading>
          <VStack gap={1}>
            <Text type="supporting" color="secondary" as="p" style={{ margin: 0, lineHeight: 1.6 }}>
              • Tarafımızca hiçbir kişisel veri (ad, e-posta, konum, not veya ilerleme) toplanmaz,
              işlenmez ve herhangi bir sunucuya iletilmez (<strong>0 KB dış veri çıkışı</strong>;
              <code>connect-src &apos;self&apos;</code>).
            </Text>
            <Text type="supporting" color="secondary" as="p" style={{ margin: 0, lineHeight: 1.6 }}>
              • Uygulamada reklam, takip çerezi (cookie) veya üçüncü taraf analitik izleyicisi
              kullanılmaz. Ad, çalışma notları ve PDF dosyalarınız yalnızca kendi cihazınızdaki{" "}
              <code>localStorage</code> ve <code>IndexedDB</code> alanında tutulur.
            </Text>
            <Text type="supporting" color="secondary" as="p" style={{ margin: 0, lineHeight: 1.6 }}>
              • Yalnızca statik dosyaları sunan barındırma altyapısı (Vercel), ağ güvenliği ve DDoS
              koruması amacıyla standart HTTP erişim kayıtlarını (IP adresi ve tarayıcı bilgisi)
              geçici olarak işleyebilir.
            </Text>
            <Text type="supporting" color="secondary" as="p" style={{ margin: 0, lineHeight: 1.6 }}>
              • Cihazınızdaki tüm yerel veriyi dilediğiniz an <strong>Ayarlar &rarr; Yerel Veriyi Sıfırla</strong>{" "}
              üzerinden tek tıkla kalıcı olarak silebilir veya <code>.json</code> yedeğiyle
              dışa aktarabilirsiniz.
            </Text>
          </VStack>
        </VStack>

        <Divider />

        <VStack gap={1.5}>
          <Heading level={2} style={{ fontSize: "1rem" }}>
            3. Eğitim Amaçlı Kullanım ve Sorumluluk Reddi
          </Heading>
          <VStack gap={1}>
            <Text type="supporting" color="secondary" as="p" style={{ margin: 0, lineHeight: 1.6 }}>
              • <strong>Sağlık Hizmetleri:</strong> İlk yardım, klinik bakım, VKİ ve serum damla/dk
              hesaplayıcıları yalnızca ders tekrar ve eğitim amaçlıdır; kesinlikle tıbbi tanı,
              tedavi veya klinik karar yerine geçmez.
            </Text>
            <Text type="supporting" color="secondary" as="p" style={{ margin: 0, lineHeight: 1.6 }}>
              • <strong>Elektrik-Elektronik &amp; İSG:</strong> Devre, tesisat, kumanda ve yüksek
              gerilim konularındaki bilgiler pratik eğitim amaçlıdır; yetkili uzman gözetimi ve
              gerekli İş Sağlığı ve Güvenliği (İSG) önlemleri olmadan fiilî elektrik uygulaması
              yapılmamalıdır.
            </Text>
            <Text type="supporting" color="secondary" as="p" style={{ margin: 0, lineHeight: 1.6 }}>
              • <strong>Muhasebe ve Finansman:</strong> KDV oranları, hesap planı ve vergi örnekleri
              eğitim amaçlıdır; yürürlükteki mevzuata göre değişebilir ve resmî mali müşavirlik
              hizmeti yerine geçmez.
            </Text>
          </VStack>
        </VStack>

        <Divider />

        <VStack gap={1.5}>
          <Heading level={2} style={{ fontSize: "1rem" }}>
            4. Uyar-Kaldır ve İçerik / Telif Bildirimi (5651)
          </Heading>
          <Text type="supporting" color="secondary" as="p" style={{ margin: 0, lineHeight: 1.65 }}>
            Hatalı bilgi düzeltmesi, telif hakkı veya içerik kaldırma talepleri için{" "}
            <a
              href="https://bozkiredu.org"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "var(--color-text-primary)", textDecoration: "underline" }}
            >
              bozkiredu.org
            </a>{" "}
            üzerinden veya{" "}
            <a
              href="https://github.com/BozkirAI/mtal-plus/issues"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "var(--color-text-primary)", textDecoration: "underline" }}
            >
              GitHub Issues (BozkirAI/mtal-plus)
            </a>{" "}
            sayfasından doğrudan bildirimde bulunabilirsiniz. Bildirimler incelenerek en kısa sürede
            güncellenir veya yayından kaldırılır.
          </Text>
        </VStack>

        <HStack hAlign="end">
          <Button label="Anladım, Kapat" variant="primary" size="sm" onClick={onClose} />
        </HStack>
      </VStack>
    </dialog>
  );
}
