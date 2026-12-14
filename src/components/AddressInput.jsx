import { useEffect, useRef, useState } from 'react'
import { getAddressSuggestions } from '../lib/addressSuggestions'
import './AddressInput.css'

const WAIT_MS = 300 // search after the client stops typing for a moment, not on every key

// Address box with suggestions underneath. Works with the mouse and the keyboard
// (arrows to move, Enter to pick, Escape to close).
//
// Props:
//   id, value
//   onChange - called with the text while typing
//   onPick   - called with the full address when a suggestion is picked
function AddressInput({ id, value, onChange, onPick }) {
  const [suggestions, setSuggestions] = useState([])
  const [active, setActive] = useState(-1) // highlighted with the arrow keys, -1 = none
  const timer = useRef(null)
  const request = useRef(null)
  const listId = `${id}-suggestions`
  const open = suggestions.length > 0

  function stopSearch() {
    clearTimeout(timer.current)
    request.current?.abort()
  }

  function close() {
    stopSearch()
    setSuggestions([])
    setActive(-1)
  }

  // Cancel a search that is still running when the page closes
  useEffect(() => () => {
    clearTimeout(timer.current)
    request.current?.abort()
  }, [])

  function handleChange(event) {
    const text = event.target.value
    onChange(text)
    stopSearch()
    setActive(-1)
    timer.current = setTimeout(async () => {
      const controller = new AbortController()
      request.current = controller
      const found = await getAddressSuggestions(text, controller.signal)
      if (!controller.signal.aborted) setSuggestions(found)
    }, WAIT_MS)
  }

  function pick(address) {
    close()
    onPick(address)
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter') {
      if (active >= 0) {
        event.preventDefault() // pick it instead of sending the form
        pick(suggestions[active])
      } else {
        close()
      }
    } else if (event.key === 'Escape') {
      close()
    } else if (open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((active + step + suggestions.length) % suggestions.length)
    }
  }

  return (
    <div className="address-input">
      <input
        id={id}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        placeholder="1 South Frederick Street"
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onBlur={close}
      />
      <ul id={listId} role="listbox" aria-label="Address suggestions" className="address-list" hidden={!open}>
        {suggestions.map((address, i) => (
          <li
            key={address}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            // mousedown, because the box closes the list when it loses focus
            onMouseDown={(event) => { event.preventDefault(); pick(address) }}
          >
            {address}
          </li>
        ))}
      </ul>
    </div>
  )
}

export default AddressInput
