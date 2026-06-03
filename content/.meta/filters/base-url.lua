-- Pandoc Lua filter to prepend BASE_URL to all absolute links and images in the AST.
local base_url = os.getenv("BASE_URL") or ""

function Link(el)
  if base_url ~= "" then
    local target = el.target
    if target:sub(1, 1) == "/" and target:sub(2, 2) ~= "/" then
      if target:sub(1, #base_url) ~= base_url then
        el.target = base_url .. target
      end
    end
  end
  return el
end

function Image(el)
  if base_url ~= "" then
    local src = el.src
    if src:sub(1, 1) == "/" and src:sub(2, 2) ~= "/" then
      if src:sub(1, #base_url) ~= base_url then
        el.src = base_url .. src
      end
    end
  end
  return el
end
