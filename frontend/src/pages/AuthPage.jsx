import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import BrandLogo from "../components/shell/BrandLogo";
import "../styles/auth.css";
export default function AuthPage({ register = false }) {
  const {user,checking,signIn,problem} = useAuth();
  const location = useLocation();
  const [name,setName]=useState(""); const [email,setEmail]=useState(""); const [password,setPassword]=useState("");
  const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
  const target = location.state?.from;
  const destination = typeof target === "string" && /^\/(start|workspace|dashboard|upload|history)(\?|$)/.test(target) ? target : "/start";
  if (user) return <Navigate to={destination} replace/>;
  async function submit(e) {
    e.preventDefault(); if (busy) return; setBusy(true);setError("");
    try { await signIn({email,password,...(register?{name}:{})},register); } catch(e) { setError(e.message); } finally {setBusy(false);}
  }
  return <main className="auth-page"><section className="auth-card"><Link to="/" aria-label="Accueil"><BrandLogo height={38}/></Link>
    <h1>{register?"Créer un compte":"Connexion"}</h1><p>Retrouvez vos données et vos conversations dans votre espace personnel.</p>
    <form onSubmit={submit}>
      {register&&<label>Nom<input autoComplete="name" value={name} onChange={e=>setName(e.target.value)} required maxLength={100}/></label>}
      <label>Adresse e-mail<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required maxLength={254}/></label>
      <label>Mot de passe<input type="password" autoComplete={register?"new-password":"current-password"} value={password} onChange={e=>setPassword(e.target.value)} required minLength={register?12:1} maxLength={128}/></label>
      {register&&<small>12 caractères minimum.</small>}
      {(error||problem)&&<p className="auth-error" role="alert">{error||problem}</p>}
      <button type="submit" className="btn btn--primary btn--block" disabled={busy||checking}>{busy?"Patientez…":register?"Créer mon compte":"Se connecter"}</button>
    </form>
    <p>{register?"Déjà un compte ?":"Pas encore de compte ?"} <Link state={location.state} to={register?"/login":"/register"}>{register?"Se connecter":"S’inscrire"}</Link></p>
  </section></main>;
}
