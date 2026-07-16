"use client"

import React, { useState } from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { cn } from "@/lib/utils"

interface MarkdownRendererProps {
  content: string
  className?: string
}

export function MarkdownRenderer({ content, className }: MarkdownRendererProps) {
  // Regex to match ||spoiler|| pattern
  const processSpoilers = (node: React.ReactNode): React.ReactNode => {
    if (typeof node === "string") {
      return node.split(/(\|\|.*?\|\|)/g).map((part, i) => {
        if (part && part.startsWith("||") && part.endsWith("||")) {
          const inner = part.slice(2, -2)
          return <Spoiler key={`sp-${i}`}>{inner}</Spoiler>
        }
        return part
      })
    }
    if (Array.isArray(node)) {
      return node.map((n, i) => <React.Fragment key={i}>{processSpoilers(n)}</React.Fragment>)
    }
    if (React.isValidElement(node) && (node as React.ReactElement<any>).props.children) {
      return React.cloneElement(node as React.ReactElement<any>, {}, processSpoilers((node as React.ReactElement<any>).props.children))
    }
    return node
  }

  return (
    <div className={cn("prose prose-invert max-w-none break-words text-sm leading-relaxed", className)}>
      <ReactMarkdown 
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p className="mb-2 last:mb-0">{processSpoilers(children as string)}</p>,
          // Add more customizations if needed
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}

function Spoiler({ children }: { children: React.ReactNode }) {
  const [show, setShow] = useState(false)

  return (
    <span 
      onClick={() => setShow(!show)}
      className={cn(
        "cursor-pointer rounded px-1 transition-all duration-200",
        show ? "bg-white/10" : "bg-white/20 text-transparent select-none blur-[4px] hover:bg-white/30"
      )}
      title={show ? "Hide spoiler" : "Click to show spoiler"}
    >
      {children}
    </span>
  )
}
