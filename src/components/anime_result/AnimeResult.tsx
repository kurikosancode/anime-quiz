import type AnimeResultProps from "../../props/AnimeResultProps";
import style from "./AnimeResult.module.css";

function AnimeResult({
    animeName,
    imagePath,
    genres,
    onSelect,
}: Pick<AnimeResultProps, "animeName" | "imagePath" | "genres"> & { onSelect: () => void }) {
    return (
        <div className={style.searchResult} onMouseDown={onSelect}>
            <img src={imagePath} alt={animeName} />
            <div className={style.textDiv}>
                <p className={style.title}>{animeName}</p>
                <p className={style.genre}>{genres}</p>
            </div>
        </div>
    );
}

export default AnimeResult;
