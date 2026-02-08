import { useNavigate } from "react-router-dom"
import "./Landing.css"

function Landing() {
  const navigate = useNavigate()

  return (
    <div className="landing-root">
      <div className="icon-layer">
  <div className="icon bat" />
  <div className="icon ball" />
  <div className="icon helmet" />
  <div className="icon stumps">
  <span />
</div>
  <div className="icon gloves" />
</div>



      <div className="landing-content">
        <h1 className="landing-title">
          STUMPD
        </h1>

        <p className="landing-subtitle">
          Rate cricket.{" "}
          <span className="editorial">Rate players.</span>{" "}
          Start debates.
        </p>

        <p className="landing-description">
          A place where cricket fans drop honest ratings,
          hot takes, and opinions that deserve to be shared.
        </p>

        <button
          className="cta-button"
          onClick={() => navigate("/home")}
        >
          Enter Stumpd
        </button>
      </div>

      <div className="landing-auth">
        <button className="auth-button">Sign up</button>
        <button className="auth-button secondary">Sign in</button>
      </div>
    </div>
  )
}

export default Landing
