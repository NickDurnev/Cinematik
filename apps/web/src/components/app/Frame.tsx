interface IProps {
  youtubeURL: string;
  movieTrailer: string;
}

export const Frame = ({ youtubeURL, movieTrailer }: IProps) => {
  const origin = typeof window !== "undefined" ? window.location.origin : "";

  return (
    <iframe
      className="aspect-video h-auto desktop:min-h-[675px] laptop:min-h-[450px] laptopL:min-h-[560px] min-h-[200px] tablet:min-h-[340px] w-full desktop:max-w-[1200px] laptop:max-w-[800px] laptopL:max-w-[1000px] max-w-[min(100%,360px)] tablet:max-w-[600px] rounded-lg border-0"
      src={`${youtubeURL}${movieTrailer}?autoplay=0&mute=0&controls=1&origin=${origin}&rel=0`}
      title="video"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      allowFullScreen
    />
  );
};
