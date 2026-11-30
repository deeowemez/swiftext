import priceBlob from "../../assets/images/blob/pricing/price-blob.svg";
import boxCheckIcon from "../../assets/images/round-box-check.svg";

const Pricing = () => (
  <section className="flex flex-col items-center justify-center px-5 py-20 font-sserif lg:flex-row">
    <div className="flex w-full max-w-screen-xl justify-center md:w-4/5 lg:w-5/6">
      <img src={priceBlob} alt="" className="w-11/12 p-8 md:w-4/5 md:p-16" />
    </div>
    <div className="flex flex-col gap-6">
      <h2 className="py-10 text-3xl font-bold sm:text-4xl xl:text-6xl">
        Get Started Today, Absolutely Free!
      </h2>
      <ul className="flex flex-col gap-6 text-2xl text-[#333333] md:text-3xl lg:text-4xl xl:text-5xl">
        <li className="flex items-center gap-3">
          <img src={boxCheckIcon} alt="" />
          PDF and Word files
        </li>
        <li className="flex items-center gap-3">
          <img src={boxCheckIcon} alt="" />
          Up to 10 MB per file
        </li>
      </ul>
    </div>
  </section>
);

export default Pricing;
