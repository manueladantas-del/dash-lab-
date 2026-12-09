import React from "react";

interface LogoProps {
  className?: string;
  lightText?: boolean;
}

export default function Logo({ className = "h-12 md:h-14", lightText = true }: LogoProps) {
  return (
    <div className={`flex items-center gap-3 select-none ${className}`}>
      <svg
        viewBox="10 10 70 85"
        className="h-full w-auto shrink-0"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Gradients to make the swoops look high-fidelity and modern */}
          <linearGradient id="skyGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0B4D8C" />
            <stop offset="50%" stopColor="#11A4CE" />
            <stop offset="100%" stopColor="#7FDEFF" />
          </linearGradient>
          <linearGradient id="navyGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#052646" />
            <stop offset="60%" stopColor="#0B4D8C" />
            <stop offset="100%" stopColor="#11A4CE" />
          </linearGradient>
          <linearGradient id="thinGrad" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#11A4CE" />
            <stop offset="100%" stopColor="#0B4D8C" />
          </linearGradient>
        </defs>

        {/* 1. Thin outermost left crescent (Light sky/teal blue) */}
        <path
          d="M 32 82 C 16 68 12 44 26 24 C 20 34 18 52 23 70 C 26 80 30 84 32 82 Z"
          fill="url(#thinGrad)"
        />

        {/* 2. Middle crescent wave (Vibrant Sky Blue) */}
        <path
          d="M 44 88 C 18 72 10 38 34 16 C 24 28 22 46 29 68 C 34 82 40 87 44 88 Z"
          fill="url(#skyGrad)"
          opacity="0.95"
        />

        {/* 3. Innermost sweeping crescent (Thick Navy to Sky Blue) */}
        <path
          d="M 58 92 C 22 76 10 36 38 12 C 26 28 22 52 35 74 C 42 86 52 91 58 92 Z"
          fill="url(#navyGrad)"
        />

        {/* 4. Underlying splash arc that forms the bottom bowl effect */}
        <path
          d="M 32 75 C 44 84 62 81 74 76 C 56 81 38 78 32 75 Z"
          fill="#11A4CE"
          opacity="0.8"
        />
      </svg>

      {/* Brand Text Elements */}
      <div className="flex flex-col justify-center leading-tight">
        {/* 'LABORATÓRIO' top text - premium spaced geometric */}
        <span 
          className="text-[9px] md:text-[10px] font-sans font-extrabold tracking-[0.22em] text-[#11A4CE]"
        >
          LABORATÓRIO
        </span>
        
        <div className="flex items-center gap-1.5 mt-0.5">
          {/* 'Prime' dominant text */}
          <span 
            className="text-2xl md:text-3xl font-display font-black tracking-tight"
            style={{ color: lightText ? "#FFFFFF" : "#0B4D8C" }}
          >
            Prime
          </span>
          
          {/* 'Potengi' tag text */}
          <span 
            className="text-[9px] md:text-[10px] font-sans font-black tracking-wider uppercase bg-[#11A4CE] text-white px-1.5 py-0.5 rounded shrink-0"
          >
            Potengi
          </span>
        </div>
      </div>
    </div>
  );
}
