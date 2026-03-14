export default function Avatar({ isSpeaking, isLoading }) {
  return (
    <div className="flex flex-col items-center gap-3 py-6">
      {/* Avatar container with glow ring */}
      <div className="relative">
        {/* Animated glow rings when speaking */}
        {isSpeaking && (
          <>
            <div className="absolute inset-[-8px] rounded-full bg-purple-500/20 animate-ping" />
            <div className="absolute inset-[-4px] rounded-full bg-purple-500/30 sound-ring" />
          </>
        )}

        {/* Avatar image */}
        <div
          className={`relative w-44 h-44 rounded-full overflow-hidden border-[3px] transition-all duration-300 ${
            isSpeaking
              ? "border-purple-400 avatar-speaking shadow-[0_0_30px_rgba(168,85,247,0.5)]"
              : "border-purple-500/40 shadow-[0_0_15px_rgba(168,85,247,0.2)]"
          }`}
        >
          <img
            src="/avatar.png"
            alt="Maya"
            className="w-full h-full object-cover object-top"
          />

          {/* Speaking overlay: sound wave bars at bottom of avatar */}
          {isSpeaking && (
            <div className="absolute bottom-0 left-0 right-0 h-10 bg-gradient-to-t from-black/60 to-transparent flex items-end justify-center gap-[3px] pb-2">
              {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  className="w-[3px] bg-purple-400 rounded-full"
                  style={{
                    animation: `soundBar 0.4s ease-in-out ${i * 0.07}s infinite alternate`,
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Online indicator dot */}
        <div
          className={`absolute bottom-2 right-2 w-4 h-4 rounded-full border-2 border-gray-950 ${
            isSpeaking
              ? "bg-purple-400"
              : isLoading
              ? "bg-yellow-400 animate-pulse"
              : "bg-green-400"
          }`}
        />
      </div>

      {/* Name and status */}
      <div className="text-center">
        <h2 className="text-xl font-semibold text-purple-300">Maya</h2>
        <p className="text-xs text-gray-500 mt-0.5">
          {isSpeaking
            ? "Speaking..."
            : isLoading
            ? "Thinking..."
            : "Your AI Assistant"}
        </p>
      </div>
    </div>
  );
}
