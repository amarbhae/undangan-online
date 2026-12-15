
/* =========================================
   LOVE BUBBLES - WHITE & LILAC
   AMAR & MARIAM
========================================= */

(function () {
    const container = document.createElement("div");
    container.id = "loveBubblesContainer";

    Object.assign(container.style, {
        position: "fixed",
        inset: "0",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        pointerEvents: "none",
        zIndex: "999",
    });

    document.body.appendChild(container);

    const style = document.createElement("style");

    style.textContent = `
        .love-bubble {
            position: absolute;
            bottom: -40px;
            opacity: 0;
            font-size: 20px;
            animation: loveBubbleFloat linear forwards;
            text-shadow: 0 0 10px rgba(221, 198, 255, 0.5);
            user-select: none;
        }

        @keyframes loveBubbleFloat {
            0% {
                transform: translateY(0) translateX(0) scale(0.6);
                opacity: 0;
            }

            15% {
                opacity: 0.75;
            }

            50% {
                transform: translateY(-50vh) translateX(20px) scale(1);
                opacity: 0.65;
            }

            85% {
                opacity: 0.4;
            }

            100% {
                transform: translateY(-110vh) translateX(-15px) scale(1.3);
                opacity: 0;
            }
        }

        @media (prefers-reduced-motion: reduce) {
            .love-bubble {
                animation: none !important;
                display: none !important;
            }
        }
    `;

    document.head.appendChild(style);

    // Perpaduan warna putih dan lilac
    const hearts = [
        { symbol: "♡", color: "#FFFFFF" },
        { symbol: "♥", color: "#e8e4ed" },
        { symbol: "♡", color: "#EDE3FF" },
        { symbol: "❤", color: "#f6f6f7" },
        { symbol: "♥", color: "#E2D1FF" }
     

    ];

    function createLoveBubble() {
        const heart = document.createElement("span");

        heart.className = "love-bubble";

        const selected =
            hearts[Math.floor(Math.random() * hearts.length)];

        heart.textContent = selected.symbol;
        heart.style.color = selected.color;

        const size = Math.random() * 16 + 12;
        const duration = Math.random() * 7 + 8;

        heart.style.left = Math.random() * 100 + "%";
        heart.style.fontSize = size + "px";
        heart.style.animationDuration = duration + "s";

        container.appendChild(heart);

        setTimeout(() => {
            heart.remove();
        }, duration * 1000);
    }

    setInterval(createLoveBubble, 900);

})();
