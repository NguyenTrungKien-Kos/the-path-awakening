export type CutsceneArtworkKey =
  | "pantheon-dawn"
  | "betrayal-war"
  | "dark-pathway"
  | "shivering-candle"
  | "pathway-sparks"
  | "awakening-destiny";

export interface CutsceneSlide {
  id: string;
  stepNumber: number;
  artworkKey: CutsceneArtworkKey;
  externalImagePath: string;
  useExternalImage: boolean;
  title: string;
  narration: string;
  caption: string;
}

/**
 * Six-part intro cutscene summarizing the 12 Gods lore, the 6-vs-6 betrayal,
 * the creeping evil Pathway, and the Pathway Sparks bestowed upon humanity.
 * Replace `externalImagePath` files and toggle `useExternalImage` to swap in PNG art.
 */
export const INTRO_CUTSCENE_SLIDES: readonly CutsceneSlide[] = [
  {
    id: "slide-1-pantheon",
    stepNumber: 1,
    artworkKey: "pantheon-dawn",
    externalImagePath: "/assets/cutscenes/slide-1-pantheon.png",
    useExternalImage: false,
    title: "Kỷ Nguyên 12 Vị Thần",
    narration:
      "Thuở khai thiên lập địa, mười hai vị thần tối cao cùng dệt nên ánh sáng, dòng nước và nhịp thở của vạn vật. Dưới vòm sao cổ đại, thế giới từng sống trong hòa bình suốt ngàn kỷ nguyên.",
    caption: "Mười hai chòm sao hộ mệnh của kỷ nguyên đầu tiên",
  },
  {
    id: "slide-2-betrayal",
    stepNumber: 2,
    artworkKey: "betrayal-war",
    externalImagePath: "/assets/cutscenes/slide-2-betrayal.png",
    useExternalImage: false,
    title: "Cuộc Phản Bội 6 Chọi 6",
    narration:
      "Nhưng tham vọng quyền lực đã đầu độc sáu vị thần sa ngã. Đại chiến sáu chọi sáu bùng nổ trên thiên khung, xé nát đền thần và nhấn chìm mặt đất vào bóng đêm vĩnh viễn.",
    caption: "Thiên khung rạn vỡ khi sáu vị thần quay lưng với ánh sáng",
  },
  {
    id: "slide-3-dark-pathway",
    stepNumber: 3,
    artworkKey: "dark-pathway",
    externalImagePath: "/assets/cutscenes/slide-3-dark-pathway.png",
    useExternalImage: false,
    title: "Pathway Tà Ác Len Lỏi",
    narration:
      "Từ vết nứt chiến trường, dòng năng lượng Pathway hắc ám rỉ xuống trần gian. Nó nhuộm tím ngọn đuốc Đền Thờ Cổ, khiến thú hoang hóa điên và bầy Goblin cùng Slime tràn ngập rừng đêm.",
    caption: "Ánh tím Phantomite bắt đầu nuốt chửng rừng Late-Night",
  },
  {
    id: "slide-4-shivering-candle",
    stepNumber: 4,
    artworkKey: "shivering-candle",
    externalImagePath: "/assets/cutscenes/slide-4-shivering-candle.png",
    useExternalImage: false,
    title: "Ngọn Nến Shivering Candle",
    narration:
      "Giữa vòng vây quái vật từ ba phía rừng đêm, ngôi làng tiền đồn Shivering Candle vẫn le lói ánh lửa ấm. Già Làng, Luna, Bloomer, Gareth và Orin đang giữ vững phòng tuyến cuối cùng.",
    caption: "Shivering Candle — pháo đài nhỏ bé giữa màn sương đêm",
  },
  {
    id: "slide-5-pathway-sparks",
    stepNumber: 5,
    artworkKey: "pathway-sparks",
    externalImagePath: "/assets/cutscenes/slide-5-pathway-sparks.png",
    useExternalImage: false,
    title: "Ân Tứ Pathway Spark",
    narration:
      "Trước khi chìm vào giấc ngủ sâu, sáu vị thần bảo hộ đã tách phần linh hồn còn lại thành các tia lửa Pathway Spark: Flamus rực lửa, Aquamus cuộn trào và Bloomus sinh sôi, trao cho nhân loại.",
    caption: "Ba tia lửa nguyên tố giáng xuống chờ người kế thừa",
  },
  {
    id: "slide-6-awakening",
    stepNumber: 6,
    artworkKey: "awakening-destiny",
    externalImagePath: "/assets/cutscenes/slide-6-awakening.png",
    useExternalImage: false,
    title: "Khắc Tên Định Mệnh",
    narration:
      "Đêm nay, bạn tỉnh dậy tại cổng làng Shivering Candle với thanh Kiếm Rỉ Sét bên hông. Hãy khắc tên mình vào biên niên sử — cái tên này sẽ theo bạn suốt hành trình không thể đổi thay.",
    caption: "Đặt tên nhân vật cố định để bước vào Shivering Candle",
  },
] as const;
