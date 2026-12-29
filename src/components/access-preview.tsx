
import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { AgentVisual, Brand } from "@/components/studio";
import { signIn, signUp } from "@/lib/auth";

export function AccessPreview({ signup = false }: { signup?: boolean }) {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setNotice("");

    if (signup && password !== confirmPassword) {
      setNotice("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      if (signup) {
        const { data, error } = await signUp(email, password, name);

        if (error) throw error;

        if (data.session) {
          await navigate({ to: "/" });
        } else {
          setNotice("Account created! Please check your email to confirm your account, then log in.");
        }
      } else {
        const { error } = await signIn(email, password);

        if (error) throw error;

        await navigate({ to: "/" });
      }
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-screen">
      <div className="auth-art">
        <Brand />
        <div className="auth-art-content">
          <AgentVisual />
          <h1>
            Your ideas deserve
            <br />
            a little intelligence.
          </h1>
          <p>
            One thoughtful workspace for clear insights, compelling stories,
            and your next big breakthrough.
          </p>
        </div>
        <span className="small-label">
          AI Workflow Studio · Intelligent workspace
        </span>
      </div>

      <div className="auth-form-wrap">
        <form className="auth-form" onSubmit={handleSubmit}>
          <h2>{signup ? "Make room for possibility." : "Welcome back."}</h2>

          <p>
            {signup
              ? "Your next great idea starts here."
              : "A fresh perspective is just around the corner."}
          </p>

          {signup && (
            <div className="form-field">
              <label htmlFor="name">Full name</label>
              <Input
                id="name"
                placeholder="Your name"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          )}

          <div className="form-field">
            <label htmlFor="email">Email address</label>
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="password">Password</label>
            <Input
              id="password"
              type="password"
              minLength={8}
              placeholder={
                signup ? "Create a password (8+ characters)" : "Enter your password"
              }
              autoComplete={signup ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {signup && (
            <div className="form-field">
              <label htmlFor="confirmPassword">Confirm password</label>
              <Input
                id="confirmPassword"
                type="password"
                minLength={8}
                placeholder="Confirm your password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
          )}

          <button className="button-primary" type="submit" disabled={loading}>
            {loading
              ? "Please wait..."
              : signup
                ? "Create account"
                : "Log in"}
            <ArrowRight size={15} />
          </button>

          {notice && (
            <div className="form-notice" role="status">
              {notice}
            </div>
          )}

          <div className="auth-bottom">
            {signup ? "Already have an account?" : "New to the studio?"}{" "}
            <Link to={signup ? "/login" : "/signup"}>
              {signup ? "Log in" : "Sign up"}
            </Link>
          </div>

          <Link to="/" className="auth-preview-link">
            <ArrowLeft size={14} /> Explore the workspace preview
          </Link>
        </form>
      </div>
    </div>
  );
}
