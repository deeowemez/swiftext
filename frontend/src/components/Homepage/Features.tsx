import palletIcon from "../../assets/images/pallet.svg";
import clockIcon from "../../assets/images/clock.svg";
import downloadIcon from "../../assets/images/download.svg";
import ftBlob2 from "../../assets/images/blob/features/ft-blob-2.svg";
import ftBlob3 from "../../assets/images/blob/features/ft-blob-3.svg";
import ftBlob4 from "../../assets/images/blob/features/ft-blob-4.svg";
import customVideo from "../../assets/videos/custom-colours.mp4";
import customPoster from "../../assets/videos/custom-colours.jpg";
import realTimeVideo from "../../assets/videos/real-time.mp4";
import realTimePoster from "../../assets/videos/real-time.jpg";
import downloadVideo from "../../assets/videos/download.mp4";
import downloadPoster from "../../assets/videos/download.jpg";

interface FeatureProps {
  icon: string;
  title: string;
  text: string;
  blob: string;
  video: string;
  poster: string;
  videoLabel: string;
  videoFirst?: boolean;
}

const Feature = ({
  icon,
  title,
  text,
  blob,
  video,
  poster,
  videoLabel,
  videoFirst,
}: FeatureProps) => (
  <div
    className={`flex flex-col items-center xl:h-[750px] xl:flex-row ${videoFirst ? "justify-start" : "justify-end"}`}
  >
    <div
      className={`flex w-5/6 flex-col rounded-3xl bg-[#FFFCFA] p-7 xl:w-80 ${videoFirst ? "order-2" : "order-2 xl:order-1"}`}
    >
      <div className="mb-3 flex">
        <img src={icon} alt="" className="mr-3 h-6" />
        <h3 className="font-sserif text-xl font-medium text-black">{title}</h3>
      </div>
      <p className="font-dmsans text-sm text-[#737373]">{text}</p>
    </div>
    <div
      className={`relative w-4/5 lg:w-full xl:w-2/3 ${videoFirst ? "order-1" : "order-1 xl:order-2"}`}
    >
      <img src={blob} alt="" className="my-12 w-full max-w-[800px] lg:m-20 lg:w-5/6 xl:m-24" />
      <video
        src={video}
        poster={poster}
        autoPlay
        muted
        loop
        playsInline
        aria-label={videoLabel}
        className="absolute left-1/2 top-1/2 w-3/4 max-w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-[40px] shadow-lg"
      />
    </div>
  </div>
);

const Features = () => (
  <section className="flex w-full justify-center py-24">
    <div className="w-11/12 max-w-screen-xl rounded-[50px] bg-[#FFF9F5] py-20 md:w-4/5">
      <div className="text-center font-sserif">
        <h2 className="text-4xl font-medium text-black">Swift Document Summarizer</h2>
        <p className="text-[#5A5959]">Highlight text and customize styles</p>
      </div>
      <Feature
        icon={palletIcon}
        title="Custom Color Coding"
        text="Highlight information in your documents by assigning different colors for different purposes with a customizable color palette."
        blob={ftBlob2}
        video={customVideo}
        poster={customPoster}
        videoLabel="Editing the colour palette"
      />
      <Feature
        icon={clockIcon}
        title="Real-Time Preview"
        text="See your changes as you make them. Get a real-time view of your document, complete with highlights and annotations."
        blob={ftBlob3}
        video={realTimeVideo}
        poster={realTimePoster}
        videoLabel="The outline updating while highlighting"
        videoFirst
      />
      <Feature
        icon={downloadIcon}
        title="Export Formatted File"
        text="Export the formatted outline as a PDF, Word or Markdown document."
        blob={ftBlob4}
        video={downloadVideo}
        poster={downloadPoster}
        videoLabel="Exporting the outline"
      />
    </div>
  </section>
);

export default Features;
