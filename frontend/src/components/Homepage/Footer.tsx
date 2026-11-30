import { Link } from "react-router-dom";
import logoIcon from "../../assets/images/logo.svg";

const Footer = () => (
  <footer className="border-[1px] border-gray-100 bg-white py-8 font-sserif">
    <div className="flex flex-col items-center gap-3">
      <Link to="/" className="flex items-center">
        <img src={logoIcon} alt="Swiftext Logo" className="h-8 w-auto" />
        <span className="gradient-text px-1 font-title text-xl font-bold">Swiftext</span>
      </Link>
      <p className="text-center text-xs text-[#5A5959]">
        ©{new Date().getFullYear()} Swiftext
        <span aria-hidden="true"> · </span>
        <Link to="/privacy" className="underline">
          Privacy
        </Link>
        <span aria-hidden="true"> · </span>
        <Link to="/terms" className="underline">
          Terms of Service
        </Link>
      </p>
    </div>
  </footer>
);

export default Footer;
