import arrowButtonIcon from "../../assets/images/arrow-btn.svg";

const Footline = ({ onSignUpClick }: { onSignUpClick: () => void }) => (
  <section className="flex h-[600px] items-center justify-center bg-[#FF903D] px-4 font-sserif md:h-[1000px]">
    <div className="flex flex-col items-center justify-center text-center text-white">
      <h2 className="font-semi-bold pb-1 text-[50px] md:text-[80px]">Start Annotating Today</h2>
      <p className="max-w-80 pb-16 text-[19px] font-light">
        Format your annotations effortlessly within Swiftext’s streamlined interface
      </p>
      <button
        type="button"
        className="flex flex-row items-center rounded-xl bg-white px-5 py-4"
        onClick={onSignUpClick}
      >
        <span className="text-[18px] text-[#FF903D]">Create Free Account</span>
        <img src={arrowButtonIcon} alt="" className="h-10 w-10 pl-4" />
      </button>
    </div>
  </section>
);

export default Footline;
