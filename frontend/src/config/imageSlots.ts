export interface ImageSlotSpec {
  id: string;
  label: string;
  aspectRatio: string;
  recommendedSize: string;
  alt: string;
  promptHint: string;
  /** Populate with '/images/<file>.webp' once generated to auto-swap from placeholder */
  src: string | null;
}

export const IMAGE_SLOTS: Record<string, ImageSlotSpec> = {
  'hero-clinic-scene': {
    id: 'hero-clinic-scene',
    label: 'Hero Clinic Environment',
    aspectRatio: '16 / 9',
    recommendedSize: '1600×900 WebP',
    alt: 'Bright architectural medical clinic reception in white linen and dark blue stone',
    promptHint: 'Architectural daylight medical reception, crisp white walls, dark navy accents, open space on left, no text',
    src: null,
  },
  'about-facility': {
    id: 'about-facility',
    label: 'Consultation Suite Photo',
    aspectRatio: '4 / 3',
    recommendedSize: '1200×900 WebP',
    alt: 'Calm clinical consultation room in morning daylight',
    promptHint: 'Modern minimalist medical consultation room, daylight, clean white and navy palette, no text',
    src: null,
  },
  'contact-clinic': {
    id: 'contact-clinic',
    label: 'Clinic Entrance Photo',
    aspectRatio: '4 / 3',
    recommendedSize: '1200×900 WebP',
    alt: 'Outpatient medical clinic entrance in daylight',
    promptHint: 'Clean modern outpatient clinic building exterior, limestone and dark navy trim, daylight, no logos',
    src: null,
  },
  'doctor-portrait-01': {
    id: 'doctor-portrait-01',
    label: 'Physician Portrait 01',
    aspectRatio: '4 / 5',
    recommendedSize: '640×800 WebP',
    alt: 'Board-certified cardiologist portrait',
    promptHint: 'Editorial studio portrait of South Asian female cardiologist in white coat over navy blouse, #ECEFF4 backdrop',
    src: null,
  },
  'doctor-portrait-02': {
    id: 'doctor-portrait-02',
    label: 'Physician Portrait 02',
    aspectRatio: '4 / 5',
    recommendedSize: '640×800 WebP',
    alt: 'Internal medicine physician portrait',
    promptHint: 'Editorial studio portrait of East Asian male internist in white coat over navy shirt, #ECEFF4 backdrop',
    src: null,
  },
  'doctor-portrait-03': {
    id: 'doctor-portrait-03',
    label: 'Physician Portrait 03',
    aspectRatio: '4 / 5',
    recommendedSize: '640×800 WebP',
    alt: 'Consultant dermatologist portrait',
    promptHint: 'Editorial studio portrait of European female dermatologist in white coat, calm expression, #ECEFF4 backdrop',
    src: null,
  },
  'doctor-portrait-04': {
    id: 'doctor-portrait-04',
    label: 'Physician Portrait 04',
    aspectRatio: '4 / 5',
    recommendedSize: '640×800 WebP',
    alt: 'Clinical neurologist portrait',
    promptHint: 'Editorial studio portrait of Middle Eastern male neurologist in white coat and glasses, #ECEFF4 backdrop',
    src: null,
  },
  'doctor-portrait-05': {
    id: 'doctor-portrait-05',
    label: 'Physician Portrait 05',
    aspectRatio: '4 / 5',
    recommendedSize: '640×800 WebP',
    alt: 'Pediatric specialist portrait',
    promptHint: 'Editorial studio portrait of Scandinavian female pediatrician in white coat over navy knit, #ECEFF4 backdrop',
    src: null,
  },
  'doctor-portrait-06': {
    id: 'doctor-portrait-06',
    label: 'Physician Portrait 06',
    aspectRatio: '4 / 5',
    recommendedSize: '640×800 WebP',
    alt: 'Orthopedic specialist portrait',
    promptHint: 'Editorial studio portrait of Indian male orthopedic specialist in white coat, natural window light, #ECEFF4 backdrop',
    src: null,
  },
  'doctor-portrait-07': {
    id: 'doctor-portrait-07',
    label: 'Physician Portrait 07',
    aspectRatio: '4 / 5',
    recommendedSize: '640×800 WebP',
    alt: 'OB-GYN specialist portrait',
    promptHint: 'Editorial studio portrait of Hispanic female physician in crisp white coat, calm daylight, #ECEFF4 backdrop',
    src: null,
  },
  'doctor-portrait-08': {
    id: 'doctor-portrait-08',
    label: 'Physician Portrait 08',
    aspectRatio: '4 / 5',
    recommendedSize: '640×800 WebP',
    alt: 'Gastroenterologist portrait',
    promptHint: 'Editorial studio portrait of Black male gastroenterologist in white coat over navy collar, #ECEFF4 backdrop',
    src: null,
  },
};

export function getImageSlot(slotId: string): ImageSlotSpec {
  return (
    IMAGE_SLOTS[slotId] ?? {
      id: slotId,
      label: 'Clinical Image Slot',
      aspectRatio: '4 / 5',
      recommendedSize: '640×800 WebP',
      alt: 'Clinical visual placeholder',
      promptHint: 'Editorial clinical photograph on #ECEFF4 neutral background',
      src: null,
    }
  );
}
