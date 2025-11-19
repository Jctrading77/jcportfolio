"use client";
import { ReactNode } from "react";
import { motion } from "framer-motion";

type Props = {
  id?: string;
  title?: string;
  children: ReactNode;
};

export default function Section({ id, title, children }: Props) {
  return (
    <section id={id} className="mx-auto max-w-5xl px-4 py-16">
      {title && (
        <h2 className="mb-6 text-2xl font-semibold tracking-tight">
          {title}
        </h2>
      )}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-100px" }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        {children}
      </motion.div>
    </section>
  );
}