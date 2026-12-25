import { createContext, useContext, useEffect, useState } from "react";
import { getToken, setToken, getMe, loginUser, registerUser, logoutUser } from "../services/api";
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(Boolean(getToken()));
  const [problem, setProblem] = useState("");
  useEffect(() => {
    let active = true;
    const expired = () => { setUser(null); setChecking(false); sessionStorage.removeItem("datapilot.dataset"); };
    window.addEventListener("insyra:expired", expired);
    if (getToken()) getMe().then(u => { if (active && getToken()) setUser(u); }).catch(e => {
      if (active && getToken()) setProblem(e.message);
    }).finally(() => { if (active) setChecking(false); });
    return () => { active = false; window.removeEventListener("insyra:expired", expired); };
  }, []);
  async function signIn(data, register = false) {
    const result = await (register ? registerUser(data) : loginUser(data));
    sessionStorage.removeItem("datapilot.dataset");
    setToken(result.access_token); setProblem(""); setUser(result.user);
  }
  async function signOut() {
    // Do not silently report revocation if the backend cannot be reached.
    await logoutUser(); setToken(null); sessionStorage.removeItem("datapilot.dataset"); setUser(null);
  }
  return <AuthContext.Provider value={{user,checking,problem,signIn,signOut}}>{children}</AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);
