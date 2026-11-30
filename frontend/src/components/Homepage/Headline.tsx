import { Link } from "react-router-dom";
import arrowRightIcon from "../../assets/images/arrow-right.svg";
import tutorialVideo from "../../assets/videos/tutorial.mp4";
import tutorialPoster from "../../assets/videos/tutorial.jpg";
import hlBlob1 from "../../assets/images/blob/headline/hl-blob-1.svg";
import hlBlob2 from "../../assets/images/blob/headline/hl-blob-2.svg";

const Headline = () => (
  <section className="relative flex w-full flex-col items-center p-6 font-sserif md:p-16">
    <h1 className="z-10 text-center text-4xl font-bold text-black md:text-6xl">
      Easy-to-use
      <span className="block text-[#FF903D]">Annotations App</span>
    </h1>
    <p className="z-10 mb-4 mt-4 max-w-xs text-center text-sm text-[#5A5959]">
      Format your annotations effortlessly within Swiftext’s streamlined interface
    </p>
    <Link to="/files" className="z-10 flex gap-3 rounded-lg bg-[#FF903D] px-5 py-3 text-white">
      Try Swiftext for free
      <img src={arrowRightIcon} alt="" />
    </Link>
    <div className="z-10 mt-20 flex justify-center rounded-[1rem] p-3">
      <video
        src={tutorialVideo}
        poster={tutorialPoster}
        autoPlay
        muted
        loop
        playsInline
        aria-label="Swiftext tutorial: highlighting a PDF and seeing the formatted outline"
        className="z-10 w-11/12 rounded-[0.5rem] shadow-xl"
      />
    </div>
    <img src={hlBlob1} alt="" className="absolute left-0 top-0 z-0" />
    <img src={hlBlob2} alt="" className="absolute bottom-0 right-0 z-0" />
  </section>
);

export default Headline;
