import React from "react";
import Search from "@/components/Search";
import FileUploader from "@/components/FileUploader";
import { LogoutButton } from "@/components/LogoutButton";
import { SoundToggle } from "./SoundToggle";

const Header = () => {
  return (
    <header className="header">
      <Search />
      <div className="header-wrapper">
        <SoundToggle />
        <FileUploader />
        <LogoutButton />
      </div>
    </header>
  );
};
export default Header;
