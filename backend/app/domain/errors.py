class QuantumMazeError(ValueError):
    pass


class MazeGenerationError(QuantumMazeError):
    pass


class TooManyQubitsError(QuantumMazeError):
    pass


class NoRouteError(QuantumMazeError):
    pass
