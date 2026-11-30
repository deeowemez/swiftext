import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthProvider";
import logoIcon from "../../assets/images/logo.svg";

interface HeaderProps {
  onLoginClick: () => void;
  onSignUpClick: () => void;
}

const Header = ({ onLoginClick, onSignUpClick }: HeaderProps) => {
  const { firebaseUser, user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const displayName = user?.username || firebaseUser?.email;

  return (
    <header className="flex w-full flex-wrap items-center justify-between gap-4 px-4 py-1.5 font-sserif text-sm text-[#5A5959] md:px-12 lg:px-36">
      <Link to="/" className="flex">
        <img src={logoIcon} alt="Swiftext Logo" className="h-12 w-auto" />
        <span className="gradient-text px-1 py-2 font-title text-3xl font-bold">Swiftext</span>
      </Link>
      <nav aria-label="Main">
        <ul className="flex gap-x-10">
          <li>
            <Link to="/">Home</Link>
          </li>
          <li>
            <Link to="/files">Files</Link>
          </li>
        </ul>
      </nav>
      <div className="flex items-center gap-6 md:gap-16">
        {firebaseUser ? (
          <>
            <div>Hi, {displayName}!</div>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-2.5 rounded-md p-2 hover:text-red-500"
            >
              Log out
              <span aria-hidden="true" className="pl-1 pt-1">
                ↪
              </span>
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={onLoginClick}>
              Log in
            </button>
            <button
              type="button"
              onClick={onSignUpClick}
              className="rounded-lg border-2 border-[#FF903D] px-4 py-2 text-[#FF903D]"
            >
              Sign up
            </button>
          </>
        )}
      </div>
    </header>
  );
};

export default Header;
