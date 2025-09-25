"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Flag, Bomb, Smile, Frown, Trophy, Clock as ClockIcon } from "lucide-react"
import { useToast } from "@/components/ui/use-toast"

type CellValue = number | 'mine' | ''
type CellState = 'hidden' | 'revealed' | 'flagged'

interface Cell {
  value: CellValue
  state: CellState
  isMine: boolean
}

const BOARD_SIZE = 10
const MINE_COUNT = 15
const GAME_MODES = [
  { name: 'Easy', size: 8, mines: 10 },
  { name: 'Medium', size: 10, mines: 15 },
  { name: 'Hard', size: 12, mines: 25 },
]

export function MinesweeperGame() {
  const [board, setBoard] = useState<Cell[][]>([])
  const [gameOver, setGameOver] = useState(false)
  const [gameWon, setGameWon] = useState(false)
  const [flagsPlaced, setFlagsPlaced] = useState(0)
  const [timer, setTimer] = useState(0)
  const [isFirstClick, setIsFirstClick] = useState(true)
  const [gameStarted, setGameStarted] = useState(false)
  const [gameMode, setGameMode] = useState(GAME_MODES[1])
  const { toast } = useToast()

  // Initialize the board
  const initializeBoard = useCallback(() => {
    const newBoard: Cell[][] = Array(gameMode.size).fill(null).map(() => 
      Array(gameMode.size).fill(null).map(() => ({
        value: '',
        state: 'hidden',
        isMine: false
      }))
    )
    setBoard(newBoard)
    setGameOver(false)
    setGameWon(false)
    setFlagsPlaced(0)
    setTimer(0)
    setIsFirstClick(true)
    setGameStarted(false)
  }, [gameMode])

  // Place mines after first click to ensure first click is always safe
  const placeMines = useCallback((firstClickRow: number, firstClickCol: number) => {
    const newBoard = [...board]
    let minesPlaced = 0
    
    while (minesPlaced < gameMode.mines) {
      const row = Math.floor(Math.random() * gameMode.size)
      const col = Math.floor(Math.random() * gameMode.size)
      
      // Don't place mine on first click or where a mine already exists
      if ((Math.abs(row - firstClickRow) <= 1 && Math.abs(col - firstClickCol) <= 1) || newBoard[row][col].isMine) {
        continue
      }
      
      newBoard[row][col].isMine = true
      newBoard[row][col].value = 'mine'
      minesPlaced++
    }
    
    // Calculate numbers for adjacent cells
    for (let row = 0; row < gameMode.size; row++) {
      for (let col = 0; col < gameMode.size; col++) {
        if (!newBoard[row][col].isMine) {
          const adjacentMines = countAdjacentMines(newBoard, row, col)
          newBoard[row][col].value = adjacentMines > 0 ? adjacentMines : ''
        }
      }
    }
    
    setBoard(newBoard)
  }, [board, gameMode.mines, gameMode.size])

  const countAdjacentMines = (board: Cell[][], row: number, col: number): number => {
    let count = 0
    for (let r = Math.max(0, row - 1); r <= Math.min(gameMode.size - 1, row + 1); r++) {
      for (let c = Math.max(0, col - 1); c <= Math.min(gameMode.size - 1, col + 1); c++) {
        if (r === row && c === col) continue
        if (board[r][c].isMine) count++
      }
    }
    return count
  }

  // Handle cell click
  const handleCellClick = (row: number, col: number) => {
    if (gameOver || gameWon || board[row][col].state !== 'hidden') return

    // Place mines on first click (after ensuring first click is safe)
    if (isFirstClick) {
      placeMines(row, col)
      setIsFirstClick(false)
      setGameStarted(true)
    }

    const newBoard = [...board]
    
    // If clicked on a mine, game over
    if (newBoard[row][col].isMine) {
      revealAllMines()
      setGameOver(true)
      toast({
        title: "Game Over!",
        description: "You clicked on a mine!",
        variant: "destructive",
      })
      return
    }
    
    // Reveal the cell
    revealCell(newBoard, row, col)
    
    // Check if the game is won
    checkWinCondition()
  }

  // Reveal cell and adjacent cells if they're empty
  const revealCell = (board: Cell[][], row: number, col: number) => {
    if (row < 0 || row >= gameMode.size || col < 0 || col >= gameMode.size || board[row][col].state !== 'hidden') {
      return
    }
    
    board[row][col].state = 'revealed'
    
    // If the cell is empty, reveal adjacent cells
    if (board[row][col].value === '') {
      for (let r = Math.max(0, row - 1); r <= Math.min(gameMode.size - 1, row + 1); r++) {
        for (let c = Math.max(0, col - 1); c <= Math.min(gameMode.size - 1, col + 1); c++) {
          if (r === row && c === col) continue
          revealCell(board, r, c)
        }
      }
    }
    
    setBoard([...board])
  }

  // Handle right click to place/remove flag
  const handleRightClick = (e: React.MouseEvent, row: number, col: number) => {
    e.preventDefault()
    if (gameOver || gameWon || board[row][col].state === 'revealed') return
    
    const newBoard = [...board]
    
    if (newBoard[row][col].state === 'hidden') {
      if (flagsPlaced >= gameMode.mines) return // Can't place more flags than mines
      newBoard[row][col].state = 'flagged'
      setFlagsPlaced(prev => prev + 1)
    } else {
      newBoard[row][col].state = 'hidden'
      setFlagsPlaced(prev => prev - 1)
    }
    
    setBoard(newBoard)
    
    // Check if the game is won after placing a flag
    checkWinCondition()
  }

  // Reveal all mines when game is lost
  const revealAllMines = () => {
    const newBoard = [...board]
    for (let row = 0; row < gameMode.size; row++) {
      for (let col = 0; col < gameMode.size; col++) {
        if (newBoard[row][col].isMine) {
          newBoard[row][col].state = 'revealed'
        }
      }
    }
    setBoard(newBoard)
  }

  // Check if the game is won
  const checkWinCondition = () => {
    let allNonMinesRevealed = true
    
    for (let row = 0; row < gameMode.size; row++) {
      for (let col = 0; col < gameMode.size; col++) {
        if (!board[row][col].isMine && board[row][col].state !== 'revealed') {
          allNonMinesRevealed = false
          break
        }
      }
      if (!allNonMinesRevealed) break
    }
    
    if (allNonMinesRevealed) {
      setGameWon(true)
      setGameOver(true)
      setGameStarted(false)
      toast({
        title: "Congratulations!",
        description: `You won in ${timer} seconds!`,
        className: "bg-green-500 text-white",
      })
    }
  }

  // Timer effect
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null
    
    if (gameStarted && !gameOver && !gameWon) {
      interval = setInterval(() => {
        setTimer(prev => prev + 1)
      }, 1000)
    }
    
    return () => {
      if (interval) clearInterval(interval)
    }
  }, [gameStarted, gameOver, gameWon])

  // Initialize board on mount and when game mode changes
  useEffect(() => {
    initializeBoard()
  }, [initializeBoard, gameMode])

  // Get cell background color based on value
  const getCellColor = (value: CellValue) => {
    if (value === 'mine') return 'bg-red-500'
    const colors = [
      'bg-blue-50',
      'text-blue-600 font-bold',
      'text-green-600 font-bold',
      'text-red-600 font-bold',
      'text-purple-800 font-bold',
      'text-yellow-600 font-bold',
      'text-cyan-600 font-bold',
      'text-black font-bold',
      'text-gray-600 font-bold',
    ]
    return typeof value === 'number' ? colors[value] || '' : ''
  }

  // Get cell content based on value and state
  const getCellContent = (cell: Cell) => {
    if (cell.state === 'hidden') return null
    if (cell.state === 'flagged') return <Flag className="h-4 w-4 text-red-500" />
    if (cell.isMine) return <Bomb className="h-4 w-4" />
    return cell.value || ''
  }

  return (
    <Card className="w-full max-w-4xl mx-auto">
      <CardHeader>
        <div className="flex justify-between items-center">
          <div>
            <CardTitle className="text-2xl flex items-center gap-2">
              <Gamepad2 className="h-6 w-6" />
              Minesweeper
            </CardTitle>
            <CardDescription>Clear the minefield without detonating any mines</CardDescription>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Flag className="h-5 w-5 text-red-500" />
              <span>{gameMode.mines - flagsPlaced}</span>
            </div>
            <div className="flex items-center gap-2">
              <ClockIcon className="h-5 w-5" />
              <span>{timer}s</span>
            </div>
            <Button 
              size="sm" 
              variant="outline" 
              onClick={initializeBoard}
              className="flex items-center gap-1"
            >
              <Smile className="h-4 w-4" />
              New Game
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="mb-4 flex flex-wrap gap-2">
          {GAME_MODES.map(mode => (
            <Button
              key={mode.name}
              variant={gameMode.name === mode.name ? "default" : "outline"}
              size="sm"
              onClick={() => setGameMode(mode)}
              disabled={gameStarted && !gameOver && !gameWon}
            >
              {mode.name}
            </Button>
          ))}
        </div>
        
        <div className="flex justify-center mb-6">
          <div className="bg-gray-100 dark:bg-gray-800 p-4 rounded-lg">
            <div 
              className="grid gap-px bg-gray-300 dark:bg-gray-700"
              style={{
                gridTemplateColumns: `repeat(${gameMode.size}, minmax(0, 1fr))`,
                width: 'fit-content',
              }}
            >
              {board.map((row, rowIndex) =>
                row.map((cell, colIndex) => (
                  <button
                    key={`${rowIndex}-${colIndex}`}
                    className={`
                      w-8 h-8 flex items-center justify-center text-sm font-mono
                      ${cell.state === 'hidden' ? 'bg-white dark:bg-gray-600 hover:bg-gray-100 dark:hover:bg-gray-500' : 'bg-gray-50 dark:bg-gray-700'}
                      ${cell.state === 'revealed' ? 'border border-gray-200 dark:border-gray-600' : 'border border-gray-300 dark:border-gray-600'}
                      ${getCellColor(cell.value)}
                      transition-colors duration-150
                    `}
                    onClick={() => handleCellClick(rowIndex, colIndex)}
                    onContextMenu={(e) => handleRightClick(e, rowIndex, colIndex)}
                    disabled={gameOver || gameWon}
                  >
                    {getCellContent(cell)}
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
        
        {(gameOver || gameWon) && (
          <div className={`text-center p-4 rounded-lg ${gameWon ? 'bg-green-100 dark:bg-green-900' : 'bg-red-100 dark:bg-red-900'}`}>
            <div className="flex flex-col items-center justify-center gap-2">
              {gameWon ? (
                <>
                  <Trophy className="h-8 w-8 text-yellow-500" />
                  <h3 className="text-lg font-semibold">You Won!</h3>
                  <p>You cleared the minefield in {timer} seconds!</p>
                </>
              ) : (
                <>
                  <Frown className="h-8 w-8 text-red-500" />
                  <h3 className="text-lg font-semibold">Game Over!</h3>
                  <p>You hit a mine!</p>
                </>
              )}
              <Button 
                onClick={initializeBoard}
                className="mt-2"
                variant={gameWon ? "default" : "destructive"}
              >
                Play Again
              </Button>
            </div>
          </div>
        )}
        
        <div className="mt-6 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
          <h4 className="font-semibold mb-2">How to Play:</h4>
          <ul className="text-sm space-y-1 text-gray-700 dark:text-gray-300">
            <li>• Left-click to reveal a cell</li>
            <li>• Right-click to place/remove a flag</li>
            <li>• Numbers show how many mines are adjacent to that cell</li>
            <li>• Clear all non-mine cells to win!</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  )
}
