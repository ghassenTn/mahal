import { motion } from "framer-motion";
import { ReactNode } from "react";

export const FadeIn = ({
    children,
    delay = 0,
    direction = "up",
    className = "",
}: {
    children: ReactNode;
    delay?: number;
    direction?: "up" | "down" | "left" | "right" | "none";
    className?: string;
}) => {
    const directions = {
        up: { y: 20, x: 0 },
        down: { y: -20, x: 0 },
        left: { x: 20, y: 0 },
        right: { x: -20, y: 0 },
        none: { x: 0, y: 0 },
    };

    return (
        <motion.div
            initial={{
                opacity: 0,
                ...directions[direction],
            }}
            whileInView={{
                opacity: 1,
                x: 0,
                y: 0,
            }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{
                duration: 0.7,
                delay,
                ease: [0.21, 0.47, 0.32, 0.98],
            }}
            className={className}
        >
            {children}
        </motion.div>
    );
};

export const StaggerContainer = ({
    children,
    className = "",
    delayChildren = 0.2,
    staggerChildren = 0.1,
    as = "div",
}: {
    children: ReactNode;
    className?: string;
    delayChildren?: number;
    staggerChildren?: number;
    as?: React.ElementType;
}) => {
    const Component = motion(as as any) as any;
    return (
        <Component
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={{
                hidden: {},
                visible: {
                    transition: {
                        staggerChildren,
                        delayChildren,
                    },
                },
            }}
            className={className}
        >
            {children}
        </Component>
    );
};

export const StaggerItem = ({ children, className = "", as = "div" }: { children: ReactNode; className?: string; as?: React.ElementType }) => {
    const Component = motion(as as any) as any;
    return (
        <Component
            variants={{
                hidden: { opacity: 0, y: 20 },
                visible: {
                    opacity: 1,
                    y: 0,
                    transition: { duration: 0.5, ease: "easeOut" },
                },
            }}
            className={className}
        >
            {children}
        </Component>
    );
};

export const Marquee = ({ children, speed = 40 }: { children: ReactNode; speed?: number }) => {
    return (
        <div className="relative flex overflow-hidden w-full group py-4">
            {/* Gradients for smooth fade out at edges */}
            <div className="pointer-events-none absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-background to-transparent z-10" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-1/4 bg-gradient-to-l from-background to-transparent z-10" />

            <motion.div
                className="flex min-w-full shrink-0 gap-8 items-center pr-8"
                animate={{
                    x: ["0%", "-100%"],
                }}
                transition={{
                    repeat: Infinity,
                    ease: "linear",
                    duration: speed,
                }}
            >
                {children}
            </motion.div>
            <motion.div
                className="flex min-w-full shrink-0 gap-8 items-center pr-8 absolute top-4"
                animate={{
                    x: ["100%", "0%"],
                }}
                transition={{
                    repeat: Infinity,
                    ease: "linear",
                    duration: speed,
                }}
                aria-hidden="true"
            >
                {children}
            </motion.div>
        </div>
    );
};
